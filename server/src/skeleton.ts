// TEMPORARY walking-skeleton route (plan 0004, slice 1). Removed in slice 5 when GenerateAndCheck exists.
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  findLiteral,
  readPackage,
  verifyGenerated,
  writeDocument,
  type TextEdit,
} from './documents/index.ts';
import { sendProblem } from './shared/http/problem.ts';

const Replacements = z.array(z.object({ from: z.string().min(1), to: z.string() })).max(100);
const generated = new Map<string, { fileName: string; bytes: Uint8Array }>();

export function registerSkeleton(app: FastifyInstance): void {
  app.post('/api/skeleton/generate', async (request, reply) => {
    let file: Uint8Array | null = null;
    const fields: Record<string, string> = {};
    for await (const part of request.parts()) {
      if (part.type === 'file') file = new Uint8Array(await part.toBuffer());
      else fields[part.fieldname] = String(part.value);
    }
    if (!file)
      return sendProblem(reply, request, 400, { code: 'request.no_file', message: 'Add a Word file.' });
    const parsed = Replacements.safeParse(JSON.parse(fields.replacements ?? '[]'));
    if (!parsed.success)
      return sendProblem(reply, request, 400, { code: 'request.invalid', message: 'Invalid replacements.' });
    const pkg = readPackage(file);
    if (!pkg.ok) return sendProblem(reply, request, 422, pkg.error);

    const edits: TextEdit[] = parsed.data.flatMap(({ from, to }) =>
      findLiteral(pkg.value, from).occurrences.map((o) => ({ ...o, value: to })),
    );
    const title = fields.title?.trim() ? fields.title.trim() : null;
    const written = writeDocument(pkg.value, edits, title);
    if (!written.ok) return sendProblem(reply, request, 422, written.error);
    const fileName = `${title ?? 'Generated contract'}.docx`;
    const report = verifyGenerated({
      baseline: pkg.value,
      edits,
      expectedTitle: title,
      bytes: written.value,
      oldValues: parsed.data.map((r) => r.from),
      authorisedReuse: [],
      fileName,
    });
    const id = randomUUID();
    if (report.passed) generated.set(id, { fileName, bytes: written.value });
    return { id: report.passed ? id : null, fileName, report };
  });

  app.get<{ Params: { id: string } }>('/api/skeleton/files/:id', async (request, reply) => {
    const file = generated.get(request.params.id);
    if (!file) return sendProblem(reply, request, 404, { code: 'file.not_found', message: 'No such file.' });
    return reply
      .type('application/vnd.openxmlformats-officedocument.wordprocessingml.document')
      .header('content-disposition', `attachment; filename="${encodeURIComponent(file.fileName)}"`)
      .send(Buffer.from(file.bytes));
  });
}
