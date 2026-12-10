import { appError, err, ok, type Result } from '../../../shared/result.ts';
import type { HandlerOptions } from '../../../shared/ports.ts';
import { fieldByCode } from '../../../standards/index.ts';
import { runValueChecks, type Finding } from '../../domain/checks.ts';
import { proposalsFor, type Contract } from '../../domain/contract.ts';
import { formatValue, planDraftPreview } from '../../domain/generation.ts';
import {
  blankFields,
  COMPUTED_FIELDS,
  isWholePercent,
  normaliseAmount,
  sensitiveDecisions,
} from '../../domain/values.ts';
import type { ApprovedStandards, ContractRepository } from '../ports.ts';

export interface ContractView {
  readonly id: string;
  readonly standardId: string;
  readonly state: Contract['state'];
  readonly returnedToDraftAt: string | null;
  readonly fields: ReadonlyArray<{
    field: string;
    label: string;
    type: string;
    computed: boolean;
    sensitive: boolean;
    standardValue: string | null;
  }>;
  readonly values: Contract['values'];
  readonly sensitive: Contract['sensitive'];
  readonly proposals: ReadonlyArray<{ field: string; value: string; sourceFile: string }>;
  /** BR-29: numbers seen in her files, as examples only. */
  readonly numbersInFiles: ReadonlyArray<{ fileName: string; value: string }>;
  readonly findings: readonly Finding[];
  readonly hasCurrentFile: boolean;
  readonly simulatedSentAt: string | null;
  /** How computed and confirmed values read in the document (BR-27a, BR-33): shown read-only. */
  readonly readsAs: Readonly<Record<string, string>>;
  readonly standardApprovedAt: string | null;
  /** What each blank reads in the Deal preview: this contract's value, or the blank's label while empty. */
  readonly preview: ReadonlyArray<{ readonly field: string; readonly value: string }>;
}

function readsAs(c: Contract): Record<string, string> {
  const out: Record<string, string> = {};
  if (normaliseAmount(c.values.scope_amount?.value ?? '')) {
    out.scope_amount_in_words = formatValue(c, 'scope_amount_in_words');
  }
  for (const [field, v] of Object.entries(c.sensitive)) {
    if (isWholePercent(v.value)) out[field] = formatValue(c, field);
  }
  return out;
}

/** Query: the contract for the Deal step. No side effects. */
export class GetContractHandler {
  private readonly contracts: ContractRepository;
  private readonly standards: ApprovedStandards;
  constructor(contracts: ContractRepository, standards: ApprovedStandards) {
    this.contracts = contracts;
    this.standards = standards;
  }
  async execute(
    q: { readonly contractId: string },
    { signal }: HandlerOptions = {},
  ): Promise<Result<ContractView>> {
    const opts = signal ? { signal } : {};
    const c = await this.contracts.get(q.contractId, opts);
    if (!c) return err(appError('contracts.not_found', 'This contract does not exist.'));
    const s = await this.standards.get(c.standardId, opts);
    if (!s) return err(appError('contracts.standard_not_found', 'The standard of this contract is missing.'));
    const sensitive = sensitiveDecisions(s);
    return ok({
      id: c.id,
      standardId: c.standardId,
      state: c.state,
      returnedToDraftAt: c.returnedToDraftAt,
      fields: blankFields(s).map((field) => {
        const d = sensitive.find((x) => x.field === field);
        const f = fieldByCode(field);
        return {
          field,
          label: f?.label ?? field,
          type: f?.type ?? 'text',
          computed: COMPUTED_FIELDS.has(field),
          sensitive: !!d,
          standardValue: d?.standardValue ?? null,
        };
      }),
      values: c.values,
      sensitive: c.sensitive,
      proposals: proposalsFor(s, c),
      numbersInFiles: s.detection.terms.find((t) => t.field === 'scope_contract_number')?.valuesByFile ?? [],
      findings: runValueChecks(s, c),
      hasCurrentFile: c.state !== 'draft',
      simulatedSentAt: c.simulatedSent?.at ?? null,
      readsAs: readsAs(c),
      standardApprovedAt: s.approval?.approvedAt ?? null,
      preview: planDraftPreview(s, c).placements.map((p) => ({ field: p.field, value: p.value })),
    });
  }
}

export interface ContractSummary {
  readonly id: string;
  readonly state: Contract['state'];
  readonly createdAt: string;
  readonly subcontractor: string;
  readonly number: string;
}

export class ListContractsHandler {
  private readonly contracts: ContractRepository;
  constructor(contracts: ContractRepository) {
    this.contracts = contracts;
  }
  async execute(
    _query: Record<string, never> = {},
    { signal }: HandlerOptions = {},
  ): Promise<Result<ContractSummary[]>> {
    void _query;
    const all = await this.contracts.list(signal ? { signal } : {});
    return ok(
      all
        .map((c) => ({
          id: c.id,
          state: c.state,
          createdAt: c.createdAt,
          subcontractor: c.values.selling_company_name?.value ?? '',
          number: c.values.scope_contract_number?.value ?? '',
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  }
}
