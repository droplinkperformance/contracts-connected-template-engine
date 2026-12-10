import { appError, err, ok, type Result } from '../../../shared/result.ts';
import type { FileStore, HandlerOptions, StoredFile } from '../../../shared/ports.ts';
import { CATALOG } from '../../domain/catalog.ts';
import { SENSITIVE_CAPABLE, WORDING_STATEMENT } from '../../domain/approval.ts';
import type { Standard } from '../../domain/standard.ts';
import type { StandardRepository } from '../ports.ts';

const PART_LABEL: Record<string, string> = {
  'word/document.xml': 'body',
  'word/header1.xml': 'header',
  'word/footer1.xml': 'footer',
};

export interface StandardView {
  readonly id: string;
  readonly status: Standard['status'];
  readonly files: Standard['files'];
  readonly baselineFileId: string;
  readonly terms: ReadonlyArray<{
    readonly id: string;
    readonly kind: string;
    readonly field: string | null;
    readonly label: string;
    readonly baselineValue: string;
    readonly valuesByFile: ReadonlyArray<{ fileName: string; value: string }>;
    readonly suggestion: { value: string; count: number; of: number } | null;
    readonly places: ReadonlyArray<{ where: string; paragraph: number; form: string }>;
    readonly reason: string | null;
  }>;
  readonly inTitle: string | null;
  readonly limits: readonly string[];
  readonly decisions: Standard['decisions'];
  readonly approval: Standard['approval'];
  /** Labels Renee can pick for a blank (BR-17), and which ones can be confirmed on every contract. */
  readonly catalog: ReadonlyArray<{ code: string; label: string; canConfirmEveryContract: boolean }>;
  /** The statement she confirms before approval (BR-23). */
  readonly wordingStatement: string;
}

export const toView = (s: Standard): StandardView => ({
  id: s.id,
  status: s.status,
  files: s.files,
  baselineFileId: s.baselineFileId,
  terms: s.detection.terms.map((t) => ({
    id: t.id,
    kind: t.kind,
    field: t.field,
    label: t.label,
    baselineValue: t.baselineValue,
    valuesByFile: t.valuesByFile,
    suggestion: t.suggestion,
    places: t.occurrences.map((o) => ({
      where: PART_LABEL[o.part] ?? o.part,
      paragraph: o.paragraph,
      form: o.form,
    })),
    reason: t.reason,
  })),
  inTitle: s.detection.titleTemplate?.field ?? null,
  limits: s.detection.limits,
  decisions: s.decisions,
  approval: s.approval,
  catalog: CATALOG.map((f) => ({
    code: f.code,
    label: f.label,
    canConfirmEveryContract: SENSITIVE_CAPABLE.has(f.code),
  })),
  wordingStatement: WORDING_STATEMENT,
});

/** Query: the standard (draft or approved) as Renee sees it. No side effects. */
export class GetStandardHandler {
  private readonly standards: StandardRepository;
  constructor(standards: StandardRepository) {
    this.standards = standards;
  }
  async execute(
    query: { readonly standardId: string },
    { signal }: HandlerOptions = {},
  ): Promise<Result<StandardView>> {
    const s = await this.standards.get(query.standardId, signal ? { signal } : {});
    if (!s) return err(appError('standards.not_found', 'This standard does not exist.'));
    return ok(toView(s));
  }
}

/** Query: the baseline Word file of a standard, shown read-only in the Standard and Deal steps. */
export class GetBaselineFileHandler {
  private readonly standards: StandardRepository;
  private readonly files: FileStore;
  constructor(standards: StandardRepository, files: FileStore) {
    this.standards = standards;
    this.files = files;
  }
  async execute(
    query: { readonly standardId: string },
    { signal }: HandlerOptions = {},
  ): Promise<Result<StoredFile>> {
    const opts = signal ? { signal } : {};
    const s = await this.standards.get(query.standardId, opts);
    if (!s) return err(appError('standards.not_found', 'This standard does not exist.'));
    const file = await this.files.get(s.baselineFileId, opts);
    return file ? ok(file) : err(appError('standards.file_not_found', 'The baseline file is missing.'));
  }
}
