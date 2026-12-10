import type { FastifyRequest } from 'fastify';

export async function readMultipart(request: FastifyRequest) {
  const files: Array<{ fileName: string; bytes: Uint8Array }> = [];
  const fields: Record<string, string> = {};
  for await (const part of request.parts()) {
    if (part.type === 'file')
      files.push({ fileName: part.filename, bytes: new Uint8Array(await part.toBuffer()) });
    else fields[part.fieldname] = String(part.value);
  }
  return { files, fields };
}
