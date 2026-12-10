import { readPackage } from '../../../documents/index.ts';
import { appError, err, ok, type Result } from '../../../shared/result.ts';
import type { Clock, FileStore, HandlerOptions, IdGenerator } from '../../../shared/ports.ts';
import { detect, type SourceFile } from '../../domain/detection.ts';
import type { StandardRepository } from '../ports.ts';

export interface StartStandardCommand {
  readonly fileIds: readonly string[];
  readonly baselineFileId: string;
}

/** Command: Renee picks exactly one baseline (BR-06); the others are comparison evidence only. */
export class StartStandardHandler {
  private readonly files: FileStore;
  private readonly standards: StandardRepository;
  private readonly clock: Clock;
  private readonly ids: IdGenerator;
  constructor(files: FileStore, standards: StandardRepository, clock: Clock, ids: IdGenerator) {
    this.files = files;
    this.standards = standards;
    this.clock = clock;
    this.ids = ids;
  }

  async execute(
    command: StartStandardCommand,
    { signal }: HandlerOptions = {},
  ): Promise<Result<{ standardId: string }>> {
    const unique = [...new Set(command.fileIds)];
    if (!unique.includes(command.baselineFileId)) {
      return err(appError('standards.baseline_not_selected', 'Choose one of your files as the baseline.'));
    }
    const sources: SourceFile[] = [];
    for (const fileId of unique) {
      const stored = await this.files.get(fileId, signal ? { signal } : {});
      if (!stored)
        return err(appError('standards.file_not_found', 'A file is missing; add it again.', { fileId }));
      const pkg = readPackage(stored.bytes);
      if (!pkg.ok) return err(pkg.error);
      sources.push({ fileId, fileName: stored.fileName, pkg: pkg.value });
    }
    const baseline = sources.find((s) => s.fileId === command.baselineFileId)!;
    const detection = detect(
      baseline,
      sources.filter((s) => s !== baseline),
    );
    if (!detection.ok) return err(detection.error);

    const id = this.ids.next();
    await this.standards.save(
      {
        id,
        status: 'draft',
        createdAt: this.clock.now().toISOString(),
        files: sources.map((s) => ({ fileId: s.fileId, fileName: s.fileName })),
        baselineFileId: baseline.fileId,
        detection: detection.value,
        decisions: [],
        approval: null,
      },
      signal ? { signal } : {},
    );
    return ok({ standardId: id });
  }
}
