import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { sendError, sendProblem } from '../../shared/http/problem.ts';
import type {
  AcknowledgeWarningHandler,
  ConfirmSensitiveTermHandler,
  CreateContractHandler,
  SetContractValuesHandler,
} from '../application/commands/contract-commands.ts';
import type { GetContractHandler, ListContractsHandler } from '../application/queries/get-contract.ts';
import type {
  GenerateAndCheckHandler,
  MarkReadyHandler,
} from '../application/commands/generate-and-ready.ts';
import type {
  GetContractFileHandler,
  GetDraftPreviewHandler,
  GetReviewHandler,
} from '../application/queries/review.ts';
import type { ProposeFromNotesHandler } from '../application/queries/propose-from-notes.ts';

export interface ContractsHandlers {
  readonly createContract: CreateContractHandler;
  readonly setValues: SetContractValuesHandler;
  readonly confirmSensitive: ConfirmSensitiveTermHandler;
  readonly acknowledge: AcknowledgeWarningHandler;
  readonly getContract: GetContractHandler;
  readonly listContracts: ListContractsHandler;
  readonly generate: GenerateAndCheckHandler;
  readonly markReady: MarkReadyHandler;
  readonly getReview: GetReviewHandler;
  readonly getFile: GetContractFileHandler;
  readonly getDraft: GetDraftPreviewHandler;
  readonly proposeFromNotes: ProposeFromNotesHandler;
}

const invalid = { code: 'request.invalid', message: 'Invalid request.' };
const CreateBody = z.object({ standardId: z.string().min(1).max(100) });
const ValuesBody = z.object({
  values: z
    .array(
      z.object({
        field: z.string().min(1).max(100),
        value: z.string().max(5000),
        origin: z.enum(['typed', 'reused_from_file', 'same_as_signer', 'from_notes']),
        sourceFile: z.string().max(300).optional(),
        sourceText: z.string().max(1000).optional(),
      }),
    )
    .min(1)
    .max(50),
});
const SensitiveBody = z.object({ value: z.string().min(1).max(10) });
const NotesBody = z.object({ text: z.string().min(1).max(5000) });
const AckBody = z.object({ findingId: z.string().min(1).max(200) });
const ReadyBody = z.object({ reviewed: z.boolean() });
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export function registerContractsRoutes(app: FastifyInstance, h: ContractsHandlers): void {
  app.post('/api/contracts', async (request, reply) => {
    const body = CreateBody.safeParse(request.body);
    if (!body.success) return sendProblem(reply, request, 400, invalid);
    const r = await h.createContract.execute(body.data);
    return r.ok ? reply.code(201).send(r.value) : sendError(reply, request, r.error);
  });

  app.get('/api/contracts', async () => {
    const r = await h.listContracts.execute();
    return r.ok ? r.value : [];
  });

  app.get<{ Params: { id: string } }>('/api/contracts/:id', async (request, reply) => {
    const r = await h.getContract.execute({ contractId: request.params.id });
    return r.ok ? r.value : sendError(reply, request, r.error);
  });

  app.put<{ Params: { id: string } }>('/api/contracts/:id/values', async (request, reply) => {
    const body = ValuesBody.safeParse(request.body);
    if (!body.success) return sendProblem(reply, request, 400, invalid);
    const values = body.data.values.map(({ sourceFile, ...rest }) =>
      sourceFile ? { ...rest, sourceFile } : rest,
    );
    const r = await h.setValues.execute({ contractId: request.params.id, values });
    return r.ok ? r.value : sendError(reply, request, r.error);
  });

  app.put<{ Params: { id: string; field: string } }>(
    '/api/contracts/:id/sensitive/:field',
    async (request, reply) => {
      const body = SensitiveBody.safeParse(request.body);
      if (!body.success) return sendProblem(reply, request, 400, invalid);
      const r = await h.confirmSensitive.execute({
        contractId: request.params.id,
        field: request.params.field,
        value: body.data.value,
      });
      return r.ok ? r.value : sendError(reply, request, r.error);
    },
  );

  app.post<{ Params: { id: string } }>('/api/contracts/:id/acknowledgements', async (request, reply) => {
    const body = AckBody.safeParse(request.body);
    if (!body.success) return sendProblem(reply, request, 400, invalid);
    const r = await h.acknowledge.execute({ contractId: request.params.id, findingId: body.data.findingId });
    return r.ok ? r.value : sendError(reply, request, r.error);
  });

  app.post<{ Params: { id: string } }>('/api/contracts/:id/generate', async (request, reply) => {
    const r = await h.generate.execute({ contractId: request.params.id });
    return r.ok ? r.value : sendError(reply, request, r.error);
  });

  app.post<{ Params: { id: string } }>('/api/contracts/:id/ready', async (request, reply) => {
    const body = ReadyBody.safeParse(request.body);
    if (!body.success) return sendProblem(reply, request, 400, invalid);
    const r = await h.markReady.execute({ contractId: request.params.id, reviewed: body.data.reviewed });
    return r.ok ? r.value : sendError(reply, request, r.error);
  });

  app.get<{ Params: { id: string } }>('/api/contracts/:id/review', async (request, reply) => {
    const r = await h.getReview.execute({ contractId: request.params.id });
    return r.ok ? r.value : sendError(reply, request, r.error);
  });

  // A query with a body: the notes are too long for a URL and must not end up in logs. Nothing is stored.
  app.post<{ Params: { id: string } }>('/api/contracts/:id/notes/proposals', async (request, reply) => {
    const body = NotesBody.safeParse(request.body);
    if (!body.success) return sendProblem(reply, request, 400, invalid);
    const r = await h.proposeFromNotes.execute({ contractId: request.params.id, text: body.data.text });
    return r.ok ? r.value : sendError(reply, request, r.error);
  });

  app.get<{ Params: { id: string } }>('/api/contracts/:id/draft', async (request, reply) => {
    const r = await h.getDraft.execute({ contractId: request.params.id });
    if (!r.ok) return sendError(reply, request, r.error);
    return reply
      .type(DOCX)
      .header('cache-control', 'no-store')
      .header('content-disposition', `inline; filename*=UTF-8''${encodeURIComponent(r.value.fileName)}`)
      .send(Buffer.from(r.value.bytes));
  });

  for (const [path, which, disposition] of [
    ['file', 'current', 'attachment'],
    ['preview', 'preview', 'inline'],
  ] as const) {
    app.get<{ Params: { id: string } }>(`/api/contracts/:id/${path}`, async (request, reply) => {
      const r = await h.getFile.execute({ contractId: request.params.id, which });
      if (!r.ok) return sendError(reply, request, r.error);
      return reply
        .type(DOCX)
        .header(
          'content-disposition',
          `${disposition}; filename*=UTF-8''${encodeURIComponent(r.value.fileName)}`,
        )
        .send(Buffer.from(r.value.bytes));
    });
  }
}
