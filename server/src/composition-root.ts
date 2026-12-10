import { randomUUID } from 'node:crypto';
import type { Config } from './config.ts';
import type { Clock, FileStore, IdGenerator } from './shared/ports.ts';
import { FsFileStore } from './shared/infrastructure/fs-file-store.ts';
import type { StandardRepository } from './standards/application/ports.ts';
import { FileStandardRepository } from './standards/infrastructure/standard-repositories.ts';
import { ImportFilesHandler } from './standards/application/import-files/import-files.ts';
import { StartStandardHandler } from './standards/application/start-standard/start-standard.ts';
import { GetStandardHandler } from './standards/application/get-standard/get-standard.ts';
import { ListStandardsHandler } from './standards/application/get-standard/list-standards.ts';
import {
  ApproveClearMatchesHandler,
  ApproveStandardHandler,
  ClassifyTermHandler,
  SetStandardValueHandler,
} from './standards/application/decide/decide.ts';
import type { StandardsHandlers } from './standards/http/routes.ts';

export interface Adapters {
  readonly files: FileStore;
  readonly standards: StandardRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

export const fileAdapters = (config: Config): Adapters => ({
  files: new FsFileStore(config.DATA_DIR),
  standards: new FileStandardRepository(config.DATA_DIR),
  clock: { now: () => new Date() },
  ids: { next: () => randomUUID() },
});

/** The one place where adapters meet handlers. */
export function composeHandlers(a: Adapters): { standards: StandardsHandlers } {
  return {
    standards: {
      importFiles: new ImportFilesHandler(a.files),
      startStandard: new StartStandardHandler(a.files, a.standards, a.clock, a.ids),
      getStandard: new GetStandardHandler(a.standards),
      listStandards: new ListStandardsHandler(a.standards),
      classifyTerm: new ClassifyTermHandler(a.standards),
      setStandardValue: new SetStandardValueHandler(a.standards),
      approveClearMatches: new ApproveClearMatchesHandler(a.standards),
      approveStandard: new ApproveStandardHandler(a.standards, a.clock),
    },
  };
}
