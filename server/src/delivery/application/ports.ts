import type { Delivery, DeliveryMessage, SendableContract } from '../domain/delivery.ts';

type Opts = { signal?: AbortSignal };

/** One delivery record per contract (a sent contract is locked, BR-50a). */
export interface DeliveryRepository {
  getByContract(contractId: string, opts: Opts): Promise<Delivery | null>;
  save(delivery: Delivery, opts: Opts): Promise<void>;
}

/** ADR 0005: the only way out. The first adapter writes to a local outbox; nothing leaves the machine (BR-46). */
export interface EmailProvider {
  send(message: DeliveryMessage, opts: Opts): Promise<{ readonly detail: string }>;
}

/** What delivery needs from the contracts context, implemented over its public surface. */
export interface SendableContracts {
  get(contractId: string, opts: Opts): Promise<SendableContract | null>;
  /** Simulated sent and locked (BR-50a). */
  markSent(contractId: string, deliveryId: string, opts: Opts): Promise<void>;
}
