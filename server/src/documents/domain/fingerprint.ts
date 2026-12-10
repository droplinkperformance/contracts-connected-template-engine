import { createHash } from 'node:crypto';

export const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

/** Identity of the business output: sorted part names and bytes, independent of ZIP metadata (ADR 0003). */
export function contentFingerprint(entries: ReadonlyMap<string, Uint8Array>): string {
  const h = createHash('sha256');
  for (const name of [...entries.keys()].sort()) {
    const data = entries.get(name)!;
    h.update(`${name}\0${data.length}\0`).update(data);
  }
  return h.digest('hex');
}
