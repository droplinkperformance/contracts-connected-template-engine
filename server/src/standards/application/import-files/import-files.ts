import { readPackage } from '../../../documents/index.ts';
import { appError, err, ok, type Result } from '../../../shared/result.ts';
import type { FileStore, HandlerOptions } from '../../../shared/ports.ts';

export interface ImportFilesCommand {
  readonly files: ReadonlyArray<{ readonly fileName: string; readonly bytes: Uint8Array }>;
}
export interface ImportFilesResult {
  readonly files: ReadonlyArray<{ readonly fileId: string; readonly fileName: string }>;
}

/** Command: reads each Word file safely and stores it by fingerprint. Returns the ids only. */
export class ImportFilesHandler {
  private readonly files: FileStore;
  constructor(files: FileStore) {
    this.files = files;
  }

  async execute(
    command: ImportFilesCommand,
    { signal }: HandlerOptions = {},
  ): Promise<Result<ImportFilesResult>> {
    if (command.files.length === 0) return err(appError('standards.no_files', 'Add your Word contracts.'));
    for (const f of command.files) {
      const read = readPackage(f.bytes);
      if (!read.ok)
        return err(
          appError(read.error.code, `${f.fileName}: ${read.error.message}`, { fileName: f.fileName }),
        );
    }
    const stored = [];
    for (const f of command.files)
      stored.push(await this.files.put(f.fileName, f.bytes, signal ? { signal } : {}));
    return ok({ files: stored });
  }
}
