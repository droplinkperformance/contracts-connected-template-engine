import { randomUUID } from 'node:crypto';
import type { Config } from './config.ts';
import type { Clock, FileStore, IdGenerator } from './shared/ports.ts';
import { FsFileStore } from './shared/infrastructure/fs-file-store.ts';
import type { StandardRepository } from './standards/application/ports.ts';
import { FileStandardRepository } from './standards/infrastructure/standard-repositories.ts';
import { ImportFilesHandler } from './standards/application/import-files/import-files.ts';
import { StartStandardHandler } from './standards/application/start-standard/start-standard.ts';
import {
  GetBaselineFileHandler,
  GetStandardHandler,
} from './standards/application/get-standard/get-standard.ts';
import { ListStandardsHandler } from './standards/application/get-standard/list-standards.ts';
import {
  ApproveClearMatchesHandler,
  ApproveStandardHandler,
  ClassifyTermHandler,
  SetStandardValueHandler,
} from './standards/application/decide/decide.ts';
import type { StandardsHandlers } from './standards/http/routes.ts';
import type { ContractRepository, DocumentWriter } from './contracts/application/ports.ts';
import {
  ApprovedStandardsFromRepository,
  directWriter,
  FileContractRepository,
} from './contracts/infrastructure/adapters.ts';
import {
  AcknowledgeWarningHandler,
  ConfirmSensitiveTermHandler,
  CreateContractHandler,
  SetContractValuesHandler,
} from './contracts/application/commands/contract-commands.ts';
import { GetContractHandler, ListContractsHandler } from './contracts/application/queries/get-contract.ts';
import type { ContractsHandlers } from './contracts/http/routes.ts';
import {
  GenerateAndCheckHandler,
  MarkReadyHandler,
} from './contracts/application/commands/generate-and-ready.ts';
import {
  GetContractFileHandler,
  GetDraftPreviewHandler,
  GetReviewHandler,
} from './contracts/application/queries/review.ts';
import { ProposeFromNotesHandler } from './contracts/application/queries/propose-from-notes.ts';

export interface Adapters {
  readonly files: FileStore;
  readonly standards: StandardRepository;
  readonly contracts: ContractRepository;
  readonly writer: DocumentWriter;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

export const fileAdapters = (config: Config): Adapters => ({
  files: new FsFileStore(config.DATA_DIR),
  standards: new FileStandardRepository(config.DATA_DIR),
  contracts: new FileContractRepository(config.DATA_DIR),
  writer: directWriter,
  clock: { now: () => new Date() },
  ids: { next: () => randomUUID() },
});

/** The one place where adapters meet handlers. */
export function composeHandlers(a: Adapters): { standards: StandardsHandlers; contracts: ContractsHandlers } {
  const approved = new ApprovedStandardsFromRepository(a.standards);
  return {
    standards: {
      importFiles: new ImportFilesHandler(a.files),
      startStandard: new StartStandardHandler(a.files, a.standards, a.clock, a.ids),
      getStandard: new GetStandardHandler(a.standards),
      listStandards: new ListStandardsHandler(a.standards),
      getBaseline: new GetBaselineFileHandler(a.standards, a.files),
      classifyTerm: new ClassifyTermHandler(a.standards),
      setStandardValue: new SetStandardValueHandler(a.standards),
      approveClearMatches: new ApproveClearMatchesHandler(a.standards),
      approveStandard: new ApproveStandardHandler(a.standards, a.clock),
    },
    contracts: {
      createContract: new CreateContractHandler(a.contracts, approved, a.clock, a.ids),
      setValues: new SetContractValuesHandler(a.contracts, approved, a.clock),
      confirmSensitive: new ConfirmSensitiveTermHandler(a.contracts, approved, a.clock),
      acknowledge: new AcknowledgeWarningHandler(a.contracts, approved, a.clock),
      getContract: new GetContractHandler(a.contracts, approved),
      listContracts: new ListContractsHandler(a.contracts),
      generate: new GenerateAndCheckHandler(a.contracts, approved, a.files, a.writer, a.clock),
      markReady: new MarkReadyHandler(a.contracts, approved, a.clock),
      getReview: new GetReviewHandler(a.contracts, approved),
      getFile: new GetContractFileHandler(a.contracts, approved, a.files),
      getDraft: new GetDraftPreviewHandler(a.contracts, approved, a.files, a.writer),
      proposeFromNotes: new ProposeFromNotesHandler(a.contracts, approved),
    },
  };
}
