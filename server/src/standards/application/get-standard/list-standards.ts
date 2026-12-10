import { ok, type Result } from '../../../shared/result.ts';
import type { HandlerOptions } from '../../../shared/ports.ts';
import type { StandardRepository } from '../ports.ts';

export interface StandardSummary {
  readonly id: string;
  readonly status: 'draft' | 'approved';
  readonly createdAt: string;
  readonly approvedAt: string | null;
  readonly baselineFileName: string;
}

/** Query: standards for Home, newest first. */
export class ListStandardsHandler {
  private readonly repo: StandardRepository;
  constructor(repo: StandardRepository) {
    this.repo = repo;
  }
  async execute(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the query has no parameters; kept for the uniform signature
    _query: Record<string, never> = {},
    { signal }: HandlerOptions = {},
  ): Promise<Result<StandardSummary[]>> {
    const all = await this.repo.list(signal ? { signal } : {});
    return ok(
      all
        .map((s) => ({
          id: s.id,
          status: s.status,
          createdAt: s.createdAt,
          approvedAt: s.approval?.approvedAt ?? null,
          baselineFileName: s.files.find((f) => f.fileId === s.baselineFileId)?.fileName ?? '',
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  }
}
