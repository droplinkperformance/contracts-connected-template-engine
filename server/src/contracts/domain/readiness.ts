import { createHash } from 'node:crypto';
import type { IntegrityReport } from '../../documents/index.ts';
import { appError, err, ok, type Result } from '../../shared/result.ts';
import type { Standard } from '../../standards/index.ts';
import { runValueChecks, type Finding } from './checks.ts';
import type { Contract, Generation } from './contract.ts';

export const REVIEWER = 'Demonstration user (no login)'; // A11

/** Every value the file was built from; a different hash means the file is stale. */
export const valuesHash = (c: Contract): string =>
  createHash('sha256')
    .update(JSON.stringify([c.values, c.sensitive]))
    .digest('hex');

/** File checks (BR-36c, BR-36f, BR-40): Must fix findings from the integrity report of the generated file. */
export function fileFindings(report: IntegrityReport | null, generationError: string | null): Finding[] {
  const base = { field: null, relatedFields: [], acknowledged: false } as const;
  if (generationError) {
    return [
      {
        ...base,
        id: 'generation_failed:',
        check: 'generation_failed',
        severity: 'error',
        message: generationError,
      },
    ];
  }
  if (!report) return [];
  const out: Finding[] = [];
  const integrityOk =
    report.readBack &&
    report.levels.textual &&
    report.levels.structural &&
    report.levels.formatting &&
    report.levels.properties;
  if (!integrityOk) {
    out.push({
      ...base,
      id: 'integrity_failed:',
      check: 'integrity_failed',
      severity: 'error',
      message: 'The file check failed: the generated file does not match your standard.',
    });
  }
  for (const l of report.leftovers) {
    out.push({
      ...base,
      id: `old_value_left:${l.where}:${l.value}`,
      check: 'old_value_left',
      severity: 'error',
      message: `An old value from your files is still in the ${l.where === 'file name' ? 'file name' : 'file'}.`,
    });
  }
  return out;
}

export interface Readiness {
  readonly findings: readonly Finding[];
  readonly generated: boolean;
  readonly current: boolean;
  readonly mustFix: number;
  readonly toAcknowledge: number;
  readonly canMarkReady: boolean;
}

/** BR-42 conditions, except the final confirmation, which comes with the command. */
export function readiness(standard: Standard, contract: Contract): Readiness {
  const g: Generation | null = contract.generation;
  const findings = [...runValueChecks(standard, contract), ...(g?.fileFindings ?? [])];
  const current = !!g && g.valuesHash === valuesHash(contract);
  const generated = current && !!g?.fileId && !!g.report?.passed;
  const mustFix = findings.filter((f) => f.severity === 'error').length;
  const toAcknowledge = findings.filter((f) => f.severity === 'warning' && !f.acknowledged).length;
  return {
    findings,
    generated,
    current,
    mustFix,
    toAcknowledge,
    canMarkReady: generated && mustFix === 0 && toAcknowledge === 0,
  };
}

export function markReady(
  standard: Standard,
  contract: Contract,
  input: { reviewed: boolean; at: Date },
): Result<Contract> {
  if (contract.state !== 'draft') return ok(contract); // already Ready, or sent and locked (BR-50a)
  const r = readiness(standard, contract);
  if (!r.current || !r.generated) {
    if (r.current && contract.generation?.fileFindings.length) {
      return err(
        appError('contracts.file_check_failed', 'The file check failed; this contract cannot become Ready.'),
      );
    }
    if (r.current && r.mustFix)
      return err(appError('contracts.must_fix_open', 'Fix the open problems first.'));
    return err(appError('contracts.not_generated', 'Check and generate the contract again.'));
  }
  if (r.mustFix) return err(appError('contracts.must_fix_open', 'Fix the open problems first.'));
  if (r.toAcknowledge) return err(appError('contracts.warnings_open', 'Acknowledge every warning first.'));
  if (!input.reviewed)
    return err(appError('contracts.review_not_confirmed', 'Confirm that you have reviewed this contract.'));
  const g = contract.generation!;
  return ok({
    ...contract,
    state: 'ready',
    snapshots: [
      ...contract.snapshots,
      {
        at: input.at.toISOString(),
        fileId: g.fileId!,
        fileName: g.fileName,
        contentFingerprint: g.report!.contentFingerprint!,
        packageSha256: g.report!.packageSha256,
        values: contract.values,
        sensitive: contract.sensitive,
        acknowledgements: contract.acknowledgements,
        reviewConfirmedBy: REVIEWER,
      },
    ],
  });
}
