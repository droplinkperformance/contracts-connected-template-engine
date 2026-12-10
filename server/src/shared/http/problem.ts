import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { AppError } from '../result.ts';

/** RFC 9457 Problem Details, the one place where errors become HTTP. No stack trace ever leaves the server. */
export function sendProblem(reply: FastifyReply, request: FastifyRequest, status: number, error: AppError) {
  return reply
    .code(status)
    .type('application/problem+json')
    .send({
      type: `urn:cc:problem:${error.code}`,
      title: error.message,
      status,
      code: error.code,
      correlationId: request.id,
      ...(error.details === undefined ? {} : { details: error.details }),
    });
}

export function registerProblemHandlers(app: FastifyInstance): void {
  app.setErrorHandler((error: Error & { statusCode?: number; code?: string }, request, reply) => {
    const status =
      error.statusCode && error.statusCode >= 400 && error.statusCode < 500 ? error.statusCode : 500;
    if (status === 500) request.log.error({ err: error }, 'unexpected error');
    const code = status === 500 ? 'internal' : `request.${(error.code ?? 'invalid').toLowerCase()}`;
    const message =
      status === 500 ? 'Something went wrong on our side.' : 'The request could not be processed.';
    return sendProblem(reply, request, status, { code, message });
  });
}
