import { readPackage, verifyGenerated } from '../../../documents/index.ts';
import { appError, err, ok, type Result } from '../../../shared/result.ts';
import type { Clock, FileStore, HandlerOptions } from '../../../shared/ports.ts';
import type { Generation } from '../../domain/contract.ts';
import { runValueChecks } from '../../domain/checks.ts';
import { planGeneration } from '../../domain/generation.ts';
import { fileFindings, markReady, valuesHash } from '../../domain/readiness.ts';
import type { ApprovedStandards, ContractRepository, DocumentWriter } from '../ports.ts';
import { updateContract } from './contract-commands.ts';

type Ack = Result<{ contractId: string }>;

/**
 * One server command (ADR 0004): value checks, then the Word file is written, read back and verified, then
 * the file checks. A route cannot skip any of it. The file is stored before the contract (ADR 0005).
 */
export class GenerateAndCheckHandler {
  private readonly contracts: ContractRepository;
  private readonly standards: ApprovedStandards;
  private readonly files: FileStore;
  private readonly writer: DocumentWriter;
  private readonly clock: Clock;
  constructor(
    contracts: ContractRepository,
    standards: ApprovedStandards,
    files: FileStore,
    writer: DocumentWriter,
    clock: Clock,
  ) {
    this.contracts = contracts;
    this.standards = standards;
    this.files = files;
    this.writer = writer;
    this.clock = clock;
  }

  async execute(c: { readonly contractId: string }, { signal }: HandlerOptions = {}): Promise<Ack> {
    const opts = signal ? { signal } : {};
    const contract = await this.contracts.get(c.contractId, opts);
    if (!contract) return err(appError('contracts.not_found', 'This contract does not exist.'));
    if (contract.state !== 'draft') return ok({ contractId: contract.id }); // Ready, or sent and locked
    const standard = await this.standards.get(contract.standardId, opts);
    if (!standard)
      return err(appError('contracts.standard_not_found', 'The standard of this contract is missing.'));

    const base = {
      generatedAt: this.clock.now().toISOString(),
      valuesHash: valuesHash(contract),
      fileId: null,
      title: null,
      report: null,
    };
    let generation: Generation;
    if (runValueChecks(standard, contract).some((f) => f.severity === 'error')) {
      generation = { ...base, fileName: '', fileFindings: [] }; // the file is not built until the values are valid
    } else {
      const p = planGeneration(standard, contract);
      const stored = await this.files.get(standard.baselineFileId, opts);
      const pkg = stored ? readPackage(stored.bytes) : null;
      const written = pkg?.ok ? this.writer.write(pkg.value, p.edits, p.title) : null;
      if (!pkg?.ok || !written?.ok) {
        generation = {
          ...base,
          fileName: p.fileName,
          title: p.title,
          fileFindings: fileFindings(null, 'The Word file could not be generated.'),
        };
      } else {
        const report = verifyGenerated({
          baseline: pkg.value,
          edits: p.edits,
          expectedTitle: p.title,
          bytes: written.value,
          oldValues: p.oldValues,
          authorisedReuse: p.authorisedReuse,
          fileName: p.fileName,
        });
        const fileId = report.passed ? (await this.files.put(p.fileName, written.value, opts)).fileId : null;
        generation = {
          ...base,
          fileId,
          fileName: p.fileName,
          title: p.title,
          report,
          fileFindings: fileFindings(report, null),
        };
      }
    }
    await this.contracts.save({ ...contract, generation }, opts);
    return ok({ contractId: contract.id });
  }
}

export interface MarkReadyCommand {
  readonly contractId: string;
  /** "I have reviewed this contract" (BR-42 final confirmation). */
  readonly reviewed: boolean;
}

export class MarkReadyHandler {
  private readonly contracts: ContractRepository;
  private readonly standards: ApprovedStandards;
  private readonly clock: Clock;
  constructor(contracts: ContractRepository, standards: ApprovedStandards, clock: Clock) {
    this.contracts = contracts;
    this.standards = standards;
    this.clock = clock;
  }
  execute(c: MarkReadyCommand, { signal }: HandlerOptions = {}): Promise<Ack> {
    return updateContract(
      this.contracts,
      this.standards,
      c.contractId,
      (k, s) => markReady(s, k, { reviewed: c.reviewed, at: this.clock.now() }),
      signal,
    );
  }
}
