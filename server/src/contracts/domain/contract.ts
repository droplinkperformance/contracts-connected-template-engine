import type { IntegrityReport } from '../../documents/index.ts';
import { appError, err, ok, type Result } from '../../shared/result.ts';
import type { Standard } from '../../standards/index.ts';
import { runValueChecks, type Finding } from './checks.ts';
import {
  blankFields,
  COMPUTED_FIELDS,
  isWholePercent,
  NOTICE_RECIPIENT,
  relatedHash,
  sensitiveDecisions,
} from './values.ts';

export type Origin = 'typed' | 'reused_from_file' | 'same_as_signer' | 'from_notes';

export interface ContractValue {
  readonly value: string;
  readonly origin: Origin;
  readonly sourceFile: string | null;
  /** BR-27b: the piece of her pasted notes a confirmed proposal came from. */
  readonly sourceText?: string;
}

export interface ValueEntry {
  readonly field: string;
  readonly value: string;
  readonly origin: Origin;
  readonly sourceFile?: string;
  readonly sourceText?: string;
}

export interface Acknowledgement {
  readonly findingId: string;
  readonly relatedHash: string;
  readonly at: string;
}

/** The result of the last "check and generate": the file, its integrity report and the file findings. */
export interface Generation {
  readonly generatedAt: string;
  /** Hash of every value used; Ready requires it to match the current values. */
  readonly valuesHash: string;
  readonly fileId: string | null;
  readonly fileName: string;
  readonly title: string | null;
  readonly report: IntegrityReport | null;
  readonly fileFindings: readonly Finding[];
}

export interface Snapshot {
  readonly at: string;
  readonly fileId: string;
  readonly fileName: string;
  readonly contentFingerprint: string;
  readonly packageSha256: string;
  readonly values: Readonly<Record<string, ContractValue>>;
  readonly sensitive: Contract['sensitive'];
  readonly acknowledgements: readonly Acknowledgement[];
  readonly reviewConfirmedBy: string;
}

export interface Contract {
  readonly id: string;
  readonly standardId: string;
  readonly standardFingerprint: string;
  /** BR-49: distinct states, never shown as one another. Simulated sent is N2 (D20). */
  readonly state: 'draft' | 'ready' | 'simulated_sent';
  readonly createdAt: string;
  readonly values: Readonly<Record<string, ContractValue>>;
  readonly sensitive: Readonly<Record<string, { readonly value: string; readonly confirmedAt: string }>>;
  readonly acknowledgements: readonly Acknowledgement[];
  readonly generation: Generation | null;
  /** Append-only (ADR 0005). The last one is current only while the state is Ready. */
  readonly snapshots: readonly Snapshot[];
  readonly returnedToDraftAt: string | null;
  /** N2: set once by the simulated send; the contract is then locked (BR-50a). Absent on older records. */
  readonly simulatedSent?: { readonly at: string; readonly deliveryId: string } | null;
}

const lockedError = () =>
  err(appError('contracts.locked', 'This contract was sent (simulated) and is locked. Nothing can change.'));

/** BR-50a: once Simulated sent, nothing changes on the contract. */
export const isLocked = (contract: Contract): boolean => contract.state === 'simulated_sent';

/** BR-45, BR-50a: only a Ready contract can be sent; afterwards it is locked. */
export function markSimulatedSent(contract: Contract, deliveryId: string, at: Date): Result<Contract> {
  if (contract.state === 'simulated_sent') return ok(contract);
  if (contract.state !== 'ready')
    return err(appError('contracts.not_ready', 'Only a Ready contract can be sent.'));
  return ok({ ...contract, state: 'simulated_sent', simulatedSent: { at: at.toISOString(), deliveryId } });
}

export function createContract(standard: Standard, id: string, at: Date): Result<Contract> {
  if (standard.status !== 'approved' || !standard.approval) {
    return err(
      appError('contracts.standard_not_approved', 'Approve the standard before starting a contract.'),
    );
  }
  return ok({
    id,
    standardId: standard.id,
    standardFingerprint: standard.approval.baselineFingerprint,
    state: 'draft',
    createdAt: at.toISOString(),
    values: {},
    sensitive: {},
    acknowledgements: [],
    generation: null,
    snapshots: [],
    returnedToDraftAt: null,
  });
}

/** Any change voids the generated file; a Ready contract returns to Draft (BR-43a); stale acknowledgements go (BR-39). */
function changed(before: Contract, next: Contract, standard: Standard, at: Date): Contract {
  const findings = runValueChecks(standard, { ...next, acknowledgements: [] });
  const acknowledgements = next.acknowledgements.filter((a) => {
    const f = findings.find((x) => x.id === a.findingId);
    return f !== undefined && relatedHash(next, f.relatedFields) === a.relatedHash;
  });
  return {
    ...next,
    acknowledgements,
    generation: null,
    state: 'draft',
    returnedToDraftAt: before.state === 'ready' ? at.toISOString() : before.returnedToDraftAt,
  };
}

export function setValues(
  contract: Contract,
  standard: Standard,
  entries: readonly ValueEntry[],
  at: Date,
): Result<Contract> {
  if (isLocked(contract)) return lockedError();
  const blanks = new Set(blankFields(standard));
  const sensitive = new Set(sensitiveDecisions(standard).map((d) => d.field));
  const values: Record<string, ContractValue> = { ...contract.values };
  for (const e of entries) {
    if (COMPUTED_FIELDS.has(e.field)) {
      return err(
        appError('contracts.computed_field', 'This value is worked out for you and cannot be typed.'),
      );
    }
    if (!blanks.has(e.field))
      return err(appError('contracts.field_not_in_standard', 'This blank is not in your standard.'));
    if (sensitive.has(e.field)) {
      return err(
        appError('contracts.sensitive_needs_confirmation', 'Confirm this term with its own choice.'),
      );
    }
    if (e.origin === 'same_as_signer') {
      if (e.field !== NOTICE_RECIPIENT)
        return err(appError('contracts.invalid_origin', 'Only notices can go to the signer.'));
      values[e.field] = { value: '', origin: 'same_as_signer', sourceFile: null };
      continue;
    }
    if (e.origin === 'reused_from_file') {
      const term = standard.detection.terms.find((t) => t.field === e.field);
      const fromFile = term?.valuesByFile.find((v) => v.fileName === e.sourceFile);
      if (!fromFile || fromFile.value !== e.value.trim()) {
        return err(
          appError('contracts.reuse_mismatch', 'This value does not match the file it is said to come from.'),
        );
      }
      values[e.field] = { value: fromFile.value, origin: 'reused_from_file', sourceFile: fromFile.fileName };
      continue;
    }
    if (e.origin === 'from_notes') {
      if (!e.sourceText?.trim() || !e.value.trim())
        return err(
          appError('contracts.invalid_origin', 'A value from your notes needs the text it came from.'),
        );
      values[e.field] = {
        value: e.value.trim(),
        origin: 'from_notes',
        sourceFile: null,
        sourceText: e.sourceText.trim(),
      };
      continue;
    }
    values[e.field] = { value: e.value.trim(), origin: 'typed', sourceFile: null };
  }
  return ok(changed(contract, { ...contract, values }, standard, at));
}

/** BR-32: explicit confirmation of a sensitive term on this contract; nothing is pre-selected. */
export function confirmSensitiveTerm(
  contract: Contract,
  standard: Standard,
  field: string,
  value: string,
  at: Date,
): Result<Contract> {
  if (isLocked(contract)) return lockedError();
  if (!sensitiveDecisions(standard).some((d) => d.field === field)) {
    return err(appError('contracts.not_sensitive', 'This blank is not confirmed on every contract.'));
  }
  if (!isWholePercent(value))
    return err(appError('contracts.invalid_value', 'Enter a whole percent from 1 to 100.'));
  const sensitive = {
    ...contract.sensitive,
    [field]: { value: String(Number(value)), confirmedAt: at.toISOString() },
  };
  return ok(changed(contract, { ...contract, sensitive }, standard, at));
}

/** BR-35, BR-39: only a WARNING can be acknowledged, and only for the values it relates to now. */
export function acknowledgeWarning(
  contract: Contract,
  standard: Standard,
  findingId: string,
  at: Date,
): Result<Contract> {
  if (isLocked(contract)) return lockedError();
  const finding = runValueChecks(standard, contract).find((f) => f.id === findingId);
  if (!finding) return err(appError('contracts.finding_not_found', 'This problem is no longer there.'));
  if (finding.severity !== 'warning')
    return err(appError('contracts.not_a_warning', 'A Must fix cannot be acknowledged.'));
  const ack = { findingId, relatedHash: relatedHash(contract, finding.relatedFields), at: at.toISOString() };
  return ok({
    ...contract,
    acknowledgements: [...contract.acknowledgements.filter((a) => a.findingId !== findingId), ack],
  });
}

const PROJECT_DETAILS = ['project_number', 'project_location_address', 'project_owner_name'];

/** BR-28: when the project name matches a project in Renee's files, propose its details, naming the file. */
export function proposalsFor(
  standard: Standard,
  contract: Contract,
): Array<{ field: string; value: string; sourceFile: string }> {
  const name = contract.values.project_name?.value.trim().toLowerCase();
  if (!name) return [];
  const project = standard.detection.terms.find((t) => t.field === 'project_name');
  const match = project?.valuesByFile.find((v) => v.value.trim().toLowerCase() === name);
  if (!match) return [];
  const blanks = new Set(blankFields(standard));
  return PROJECT_DETAILS.filter((f) => blanks.has(f)).flatMap((field) => {
    const value = standard.detection.terms
      .find((t) => t.field === field)
      ?.valuesByFile.find((v) => v.fileName === match.fileName);
    return value ? [{ field, value: value.value, sourceFile: match.fileName }] : [];
  });
}
