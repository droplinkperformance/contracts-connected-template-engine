import { z } from 'zod';
import { appError, err, ok, type Result } from '../../../shared/result.ts';
import type { Clock, HandlerOptions, IdGenerator } from '../../../shared/ports.ts';
import { delivered, draftMessage, type Delivery } from '../../domain/delivery.ts';
import type { DeliveryRepository, EmailProvider, SendableContracts } from '../ports.ts';

/** BR-45: Renee confirms recipient, message and attachment; the request says so explicitly. */
export const SendContractSchema = z.object({ confirmed: z.literal(true) });

export interface SendContractCommand {
  readonly contractId: string;
}

/**
 * N2: one confirmed send, at most one delivery (BR-47a). A second submission, or a retry of a finished send, returns
 * the recorded delivery and has no effect. Every attempt and its outcome is recorded (BR-48a); a failed attempt
 * leaves the contract Ready. Sends for one contract are serialised in this process, so two concurrent submissions
 * cannot both deliver.
 */
export class SendContractHandler {
  private readonly contracts: SendableContracts;
  private readonly deliveries: DeliveryRepository;
  private readonly email: EmailProvider;
  private readonly clock: Clock;
  private readonly ids: IdGenerator;
  private readonly inFlight = new Map<string, Promise<unknown>>();
  constructor(
    contracts: SendableContracts,
    deliveries: DeliveryRepository,
    email: EmailProvider,
    clock: Clock,
    ids: IdGenerator,
  ) {
    this.contracts = contracts;
    this.deliveries = deliveries;
    this.email = email;
    this.clock = clock;
    this.ids = ids;
  }

  async execute(
    c: SendContractCommand,
    options: HandlerOptions = {},
  ): Promise<Result<{ deliveryId: string }>> {
    const previous = this.inFlight.get(c.contractId) ?? Promise.resolve();
    const run = previous.then(() => this.send(c, options));
    const settled = run.catch(() => undefined);
    this.inFlight.set(c.contractId, settled);
    try {
      return await run;
    } finally {
      if (this.inFlight.get(c.contractId) === settled) this.inFlight.delete(c.contractId);
    }
  }

  private async send(
    c: SendContractCommand,
    { signal }: HandlerOptions,
  ): Promise<Result<{ deliveryId: string }>> {
    const opts = signal ? { signal } : {};
    const existing = await this.deliveries.getByContract(c.contractId, opts);
    if (existing && delivered(existing)) {
      await this.contracts.markSent(c.contractId, existing.id, opts); // completes a send interrupted after delivery
      return ok({ deliveryId: existing.id });
    }
    const contract = await this.contracts.get(c.contractId, opts);
    if (!contract) return err(appError('contracts.not_found', 'This contract does not exist.'));
    if (contract.state !== 'ready' || !contract.fileId)
      return err(appError('delivery.not_ready', 'Only a Ready contract can be sent.'));

    const message = draftMessage(contract, contract.fileId);
    let delivery: Delivery = existing
      ? { ...existing, message }
      : { id: this.ids.next(), contractId: contract.id, message, attempts: [] };
    try {
      const r = await this.email.send(message, opts);
      delivery = { ...delivery, attempts: [...delivery.attempts, this.attempt('delivered', r.detail)] };
    } catch (e) {
      delivery = {
        ...delivery,
        attempts: [
          ...delivery.attempts,
          this.attempt('failed', e instanceof Error ? e.message : 'unknown error'),
        ],
      };
      await this.deliveries.save(delivery, opts);
      return err(appError('delivery.failed', 'The simulated send failed. The contract is still Ready.'));
    }
    await this.deliveries.save(delivery, opts);
    await this.contracts.markSent(contract.id, delivery.id, opts);
    return ok({ deliveryId: delivery.id });
  }

  private attempt(outcome: 'delivered' | 'failed', detail: string) {
    return { at: this.clock.now().toISOString(), outcome, detail };
  }
}
