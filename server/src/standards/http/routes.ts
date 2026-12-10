import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { readMultipart } from '../../shared/http/multipart.ts';
import { sendError, sendProblem } from '../../shared/http/problem.ts';
import type { ImportFilesHandler } from '../application/import-files/import-files.ts';
import type { StartStandardHandler } from '../application/start-standard/start-standard.ts';
import type { GetStandardHandler } from '../application/get-standard/get-standard.ts';

export interface StandardsHandlers {
  readonly importFiles: ImportFilesHandler;
  readonly startStandard: StartStandardHandler;
  readonly getStandard: GetStandardHandler;
}

const StartStandardBody = z.object({
  fileIds: z
    .array(z.string().regex(/^[a-f0-9]{64}$/))
    .min(1)
    .max(10),
  baselineFileId: z.string().regex(/^[a-f0-9]{64}$/),
});

export function registerStandardsRoutes(app: FastifyInstance, h: StandardsHandlers): void {
  app.post('/api/files', async (request, reply) => {
    const { files } = await readMultipart(request);
    const r = await h.importFiles.execute({ files });
    return r.ok ? reply.code(201).send(r.value) : sendError(reply, request, r.error);
  });

  app.post('/api/standards', async (request, reply) => {
    const body = StartStandardBody.safeParse(request.body);
    if (!body.success)
      return sendProblem(reply, request, 400, { code: 'request.invalid', message: 'Invalid request.' });
    const r = await h.startStandard.execute(body.data);
    return r.ok ? reply.code(201).send(r.value) : sendError(reply, request, r.error);
  });

  app.get<{ Params: { id: string } }>('/api/standards/:id', async (request, reply) => {
    const r = await h.getStandard.execute({ standardId: request.params.id });
    return r.ok ? r.value : sendError(reply, request, r.error);
  });
}
