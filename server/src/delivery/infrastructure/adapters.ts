import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  contractFileName,
  effectiveValue,
  markSimulatedSent,
  type ContractRepository,
} from '../../contracts/index.ts';
import { JsonDocuments } from '../../shared/infrastructure/json-documents.ts';
import type { Clock } from '../../shared/ports.ts';
import type { Delivery, DeliveryMessage, SendableContract } from '../domain/delivery.ts';
import type { DeliveryRepository, EmailProvider, SendableContracts } from '../application/ports.ts';

export class FileDeliveryRepository implements DeliveryRepository {
  private readonly docs: JsonDocuments<Delivery>;
  constructor(dataDir: string) {
    this.docs = new JsonDocuments<Delivery>(dataDir, 'deliveries');
  }
  getByContract(contractId: string) {
    return this.docs.read(contractId);
  }
  save(delivery: Delivery) {
    return this.docs.write(delivery.contractId, delivery);
  }
}

export class InMemoryDeliveryRepository implements DeliveryRepository {
  private readonly items = new Map<string, Delivery>();
  async getByContract(contractId: string) {
    const d = this.items.get(contractId);
    return d ? structuredClone(d) : null;
  }
  async save(delivery: Delivery) {
    this.items.set(delivery.contractId, structuredClone(delivery));
  }
}

/** ADR 0005 first adapter: the message is written to `DATA_DIR/outbox`. No network, no real recipient (BR-46). */
export class OutboxEmailProvider implements EmailProvider {
  private readonly dir: string;
  constructor(dataDir: string) {
    this.dir = join(dataDir, 'outbox');
  }
  async send(message: DeliveryMessage) {
    if (!message.to.fictional || !message.to.email.endsWith('.example'))
      throw new Error('Only fictional recipients can be used.');
    await mkdir(this.dir, { recursive: true });
    const name = `${randomUUID()}.json`;
    await writeFile(join(this.dir, name), JSON.stringify(message, null, 2));
    return { detail: `Written to the local outbox as ${name}; no email left this machine.` };
  }
}

/** Test double: keeps the messages it was given. */
export class MemoryOutbox implements EmailProvider {
  readonly sent: DeliveryMessage[] = [];
  async send(message: DeliveryMessage) {
    this.sent.push(message);
    return { detail: 'Kept in memory; no email left this machine.' };
  }
}

/** The contracts context seen from delivery, through its public surface only (ADR 0002). */
export class ContractsForDelivery implements SendableContracts {
  private readonly contracts: ContractRepository;
  private readonly clock: Clock;
  constructor(contracts: ContractRepository, clock: Clock) {
    this.contracts = contracts;
    this.clock = clock;
  }
  async get(contractId: string, opts: { signal?: AbortSignal }): Promise<SendableContract | null> {
    const c = await this.contracts.get(contractId, opts);
    if (!c) return null;
    return {
      id: c.id,
      state: c.state,
      fileId: c.state === 'draft' ? null : (c.snapshots.at(-1)?.fileId ?? null),
      fileName: contractFileName(c),
      subcontractorName: effectiveValue(c, 'selling_company_name'),
      signerName: effectiveValue(c, 'selling_company_default_signer_name'),
      contractNumber: effectiveValue(c, 'scope_contract_number'),
    };
  }
  async markSent(contractId: string, deliveryId: string, opts: { signal?: AbortSignal }) {
    const c = await this.contracts.get(contractId, opts);
    if (!c) throw new Error(`contract ${contractId} disappeared during a send`);
    const next = markSimulatedSent(c, deliveryId, this.clock.now());
    if (!next.ok) throw new Error(next.error.message);
    if (next.value !== c) await this.contracts.save(next.value, opts);
  }
}
