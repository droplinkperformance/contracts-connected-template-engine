import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { readMultipart } from '../../shared/http/multipart.ts';
import { sendError, sendProblem } from '../../shared/http/problem.ts';
import type { ImportFilesHandler } from '../application/import-files/import-files.ts';
import type { StartStandardHandler } from '../application/start-standard/start-standard.ts';
import type { GetBaselineFileHandler, GetStandardHandler } from '../application/get-standard/get-standard.ts';
import type { ListStandardsHandler } from '../application/get-standard/list-standards.ts';
import type {
  ApproveClearMatchesHandler,
  ApproveStandardHandler,
  ClassifyTermHandler,
  SetStandardValueHandler,
} from '../application/decide/decide.ts';

export interface StandardsHandlers {
  readonly importFiles: ImportFilesHandler;
  readonly startStandard: StartStandardHandler;
  readonly getStandard: GetStandardHandler;
  readonly listStandards: ListStandardsHandler;
  readonly getBaseline: GetBaselineFileHandler;
  readonly classifyTerm: ClassifyTermHandler;
  readonly setStandardValue: SetStandardValueHandler;
  readonly approveClearMatches: ApproveClearMatchesHandler;
  readonly approveStandard: ApproveStandardHandler;
}

const StartStandardBody = z.object({
  fileIds: z
    .array(z.string().regex(/^[a-f0-9]{64}$/))
    .min(1)
    .max(10),
  baselineFileId: z.string().regex(/^[a-f0-9]{64}$/),
});

const ClassifyBody = z.object({
  termId: z.string().min(1).max(100),
  classification: z.enum(['blank', 'sensitive', 'fixed']),
  field: z.string().min(1).max(100).nullable(),
});
const StandardValueBody = z.object({ value: z.string().min(1).max(10) });
const ApprovalBody = z.object({ wordingConfirmed: z.boolean() });
const invalid = { code: 'request.invalid', message: 'Invalid request.' };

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

  app.get<{ Params: { id: string } }>('/api/standards/:id/baseline', async (request, reply) => {
    const r = await h.getBaseline.execute({ standardId: request.params.id });
    if (!r.ok) return sendError(reply, request, r.error);
    return reply
      .type('application/vnd.openxmlformats-officedocument.wordprocessingml.document')
      .header('content-disposition', `inline; filename*=UTF-8''${encodeURIComponent(r.value.fileName)}`)
      .send(Buffer.from(r.value.bytes));
  });

  app.get('/api/standards', async () => {
    const r = await h.listStandards.execute();
    return r.ok ? r.value : [];
  });

  app.post<{ Params: { id: string } }>('/api/standards/:id/decisions', async (request, reply) => {
    const body = ClassifyBody.safeParse(request.body);
    if (!body.success) return sendProblem(reply, request, 400, invalid);
    const r = await h.classifyTerm.execute({ standardId: request.params.id, ...body.data });
    return r.ok ? r.value : sendError(reply, request, r.error);
  });

  app.put<{ Params: { id: string; termId: string } }>(
    '/api/standards/:id/standard-values/:termId',
    async (request, reply) => {
      const body = StandardValueBody.safeParse(request.body);
      if (!body.success) return sendProblem(reply, request, 400, invalid);
      const r = await h.setStandardValue.execute({
        standardId: request.params.id,
        termId: request.params.termId,
        ...body.data,
      });
      return r.ok ? r.value : sendError(reply, request, r.error);
    },
  );

  app.post<{ Params: { id: string } }>('/api/standards/:id/clear-matches', async (request, reply) => {
    const r = await h.approveClearMatches.execute({ standardId: request.params.id });
    return r.ok ? r.value : sendError(reply, request, r.error);
  });

  app.post<{ Params: { id: string } }>('/api/standards/:id/approval', async (request, reply) => {
    const body = ApprovalBody.safeParse(request.body);
    if (!body.success) return sendProblem(reply, request, 400, invalid);
    const r = await h.approveStandard.execute({ standardId: request.params.id, ...body.data });
    return r.ok ? r.value : sendError(reply, request, r.error);
  });
}
