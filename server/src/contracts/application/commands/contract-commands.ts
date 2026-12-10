import { appError, err, ok, type Result } from '../../../shared/result.ts';
import type { Clock, HandlerOptions, IdGenerator } from '../../../shared/ports.ts';
import type { Standard } from '../../../standards/index.ts';
import {
  acknowledgeWarning,
  confirmSensitiveTerm,
  createContract,
  setValues,
  type Contract,
  type ValueEntry,
} from '../../domain/contract.ts';
import type { ApprovedStandards, ContractRepository } from '../ports.ts';

type Ack = Result<{ contractId: string }>;
const notFound = () => err(appError('contracts.not_found', 'This contract does not exist.'));

/** Load the contract and its standard, apply one domain change, save. Shared by the commands below. */
export async function updateContract(
  contracts: ContractRepository,
  standards: ApprovedStandards,
  contractId: string,
  change: (c: Contract, s: Standard) => Result<Contract>,
  signal?: AbortSignal,
): Promise<Ack> {
  const opts = signal ? { signal } : {};
  const contract = await contracts.get(contractId, opts);
  if (!contract) return notFound();
  const standard = await standards.get(contract.standardId, opts);
  if (!standard)
    return err(appError('contracts.standard_not_found', 'The standard of this contract is missing.'));
  const next = change(contract, standard);
  if (!next.ok) return next;
  await contracts.save(next.value, opts);
  return ok({ contractId });
}

export class CreateContractHandler {
  private readonly contracts: ContractRepository;
  private readonly standards: ApprovedStandards;
  private readonly clock: Clock;
  private readonly ids: IdGenerator;
  constructor(contracts: ContractRepository, standards: ApprovedStandards, clock: Clock, ids: IdGenerator) {
    this.contracts = contracts;
    this.standards = standards;
    this.clock = clock;
    this.ids = ids;
  }
  async execute(c: { readonly standardId: string }, { signal }: HandlerOptions = {}): Promise<Ack> {
    const opts = signal ? { signal } : {};
    const standard = await this.standards.get(c.standardId, opts);
    if (!standard)
      return err(
        appError('contracts.standard_not_approved', 'Approve the standard before starting a contract.'),
      );
    const contract = createContract(standard, this.ids.next(), this.clock.now());
    if (!contract.ok) return contract;
    await this.contracts.save(contract.value, opts);
    return ok({ contractId: contract.value.id });
  }
}

export interface SetContractValuesCommand {
  readonly contractId: string;
  readonly values: readonly ValueEntry[];
}
export class SetContractValuesHandler {
  private readonly contracts: ContractRepository;
  private readonly standards: ApprovedStandards;
  private readonly clock: Clock;
  constructor(contracts: ContractRepository, standards: ApprovedStandards, clock: Clock) {
    this.contracts = contracts;
    this.standards = standards;
    this.clock = clock;
  }
  execute(c: SetContractValuesCommand, { signal }: HandlerOptions = {}): Promise<Ack> {
    return updateContract(
      this.contracts,
      this.standards,
      c.contractId,
      (k, s) => setValues(k, s, c.values, this.clock.now()),
      signal,
    );
  }
}

export interface ConfirmSensitiveTermCommand {
  readonly contractId: string;
  readonly field: string;
  readonly value: string;
}
export class ConfirmSensitiveTermHandler {
  private readonly contracts: ContractRepository;
  private readonly standards: ApprovedStandards;
  private readonly clock: Clock;
  constructor(contracts: ContractRepository, standards: ApprovedStandards, clock: Clock) {
    this.contracts = contracts;
    this.standards = standards;
    this.clock = clock;
  }
  execute(c: ConfirmSensitiveTermCommand, { signal }: HandlerOptions = {}): Promise<Ack> {
    return updateContract(
      this.contracts,
      this.standards,
      c.contractId,
      (k, s) => confirmSensitiveTerm(k, s, c.field, c.value, this.clock.now()),
      signal,
    );
  }
}

export interface AcknowledgeWarningCommand {
  readonly contractId: string;
  readonly findingId: string;
}
export class AcknowledgeWarningHandler {
  private readonly contracts: ContractRepository;
  private readonly standards: ApprovedStandards;
  private readonly clock: Clock;
  constructor(contracts: ContractRepository, standards: ApprovedStandards, clock: Clock) {
    this.contracts = contracts;
    this.standards = standards;
    this.clock = clock;
  }
  execute(c: AcknowledgeWarningCommand, { signal }: HandlerOptions = {}): Promise<Ack> {
    return updateContract(
      this.contracts,
      this.standards,
      c.contractId,
      (k, s) => acknowledgeWarning(k, s, c.findingId, this.clock.now()),
      signal,
    );
  }
}
