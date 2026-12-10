import type { FastifyInstance } from 'fastify';
import { sendError, sendProblem } from '../../shared/http/problem.ts';
import type { GetDeliveryHandler } from '../application/get-delivery/get-delivery.ts';
import { SendContractSchema, type SendContractHandler } from '../application/send-contract/send-contract.ts';

export interface DeliveryHandlers {
  readonly send: SendContractHandler;
  readonly getDelivery: GetDeliveryHandler;
}

export function registerDeliveryRoutes(app: FastifyInstance, h: DeliveryHandlers): void {
  app.get<{ Params: { id: string } }>('/api/contracts/:id/delivery', async (request, reply) => {
    const r = await h.getDelivery.execute({ contractId: request.params.id });
    return r.ok ? r.value : sendError(reply, request, r.error);
  });

  app.post<{ Params: { id: string } }>('/api/contracts/:id/send', async (request, reply) => {
    if (!SendContractSchema.safeParse(request.body).success)
      return sendProblem(reply, request, 400, {
        code: 'request.invalid',
        message: 'Confirm the recipient, the message and the attached contract to send.',
      });
    const r = await h.send.execute({ contractId: request.params.id });
    return r.ok ? r.value : sendError(reply, request, r.error);
  });
}
