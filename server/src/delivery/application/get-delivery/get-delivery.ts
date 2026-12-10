import { appError, err, ok, type Result } from '../../../shared/result.ts';
import type { HandlerOptions } from '../../../shared/ports.ts';
import { draftMessage, type Delivery, type DeliveryMessage } from '../../domain/delivery.ts';
import type { DeliveryRepository, SendableContracts } from '../ports.ts';

export interface DeliveryView {
  /** What will be sent, shown for Renee to confirm (BR-45); only while the contract is Ready. */
  readonly draft: DeliveryMessage | null;
  /** The recorded delivery with every attempt and its outcome (BR-48a). */
  readonly delivery: Delivery | null;
}

/** N2 read side: no side effects. */
export class GetDeliveryHandler {
  private readonly contracts: SendableContracts;
  private readonly deliveries: DeliveryRepository;
  constructor(contracts: SendableContracts, deliveries: DeliveryRepository) {
    this.contracts = contracts;
    this.deliveries = deliveries;
  }
  async execute(
    q: { readonly contractId: string },
    { signal }: HandlerOptions = {},
  ): Promise<Result<DeliveryView>> {
    const opts = signal ? { signal } : {};
    const c = await this.contracts.get(q.contractId, opts);
    if (!c) return err(appError('contracts.not_found', 'This contract does not exist.'));
    return ok({
      draft: c.state === 'ready' && c.fileId ? draftMessage(c, c.fileId) : null,
      delivery: await this.deliveries.getByContract(c.id, opts),
    });
  }
}
