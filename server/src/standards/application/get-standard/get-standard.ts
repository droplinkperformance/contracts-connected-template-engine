import { appError, err, ok, type Result } from '../../../shared/result.ts';
import type { HandlerOptions } from '../../../shared/ports.ts';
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
