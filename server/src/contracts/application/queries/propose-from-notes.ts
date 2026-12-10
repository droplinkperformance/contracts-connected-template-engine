import { appError, err, ok, type Result } from '../../../shared/result.ts';
import type { HandlerOptions } from '../../../shared/ports.ts';
import { blankFields, COMPUTED_FIELDS, sensitiveDecisions } from '../../domain/values.ts';
import { proposeFromNotes, type NoteProposal } from '../../domain/notes.ts';
import type { ApprovedStandards, ContractRepository } from '../ports.ts';

export interface ProposeFromNotesQuery {
  readonly contractId: string;
  readonly text: string;
}

export interface NoteProposalsView {
  /** Only blanks of this contract's standard that she types; a blank with no proposal stays as it is. */
  readonly proposals: ReadonlyArray<NoteProposal & { readonly current: string | null }>;
}

/** BR-27b, N1: reads her pasted notes with fixed rules. A query: nothing is stored and no value changes (BR-04). */
export class ProposeFromNotesHandler {
  private readonly contracts: ContractRepository;
  private readonly standards: ApprovedStandards;
  constructor(contracts: ContractRepository, standards: ApprovedStandards) {
    this.contracts = contracts;
    this.standards = standards;
  }

  async execute(
    q: ProposeFromNotesQuery,
    { signal }: HandlerOptions = {},
  ): Promise<Result<NoteProposalsView>> {
    const opts = signal ? { signal } : {};
    const c = await this.contracts.get(q.contractId, opts);
    if (!c) return err(appError('contracts.not_found', 'This contract does not exist.'));
    const s = await this.standards.get(c.standardId, opts);
    if (!s) return err(appError('contracts.standard_not_found', 'The standard of this contract is missing.'));
    const sensitive = new Set(sensitiveDecisions(s).map((d) => d.field));
    const typed = new Set(blankFields(s).filter((f) => !COMPUTED_FIELDS.has(f) && !sensitive.has(f)));
    return ok({
      proposals: proposeFromNotes(q.text)
        .filter((p) => typed.has(p.field) && c.values[p.field]?.value !== p.value)
        .map((p) => ({ ...p, current: c.values[p.field]?.value || null })),
    });
  }
}
