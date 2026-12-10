import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sha256 } from '../../documents/index.ts';
import type { FileStore, StoredFile } from '../ports.ts';

/** Content-addressed files on the volume; temp file then rename. */
export class FsFileStore implements FileStore {
  private readonly dir: string;
  constructor(dataDir: string) {
    this.dir = join(dataDir, 'files');
  }

  async put(fileName: string, bytes: Uint8Array, opts: { signal?: AbortSignal }) {
    await mkdir(this.dir, { recursive: true });
    const fileId = sha256(bytes);
    const base = join(this.dir, fileId);
    await writeFile(`${base}.tmp`, bytes, { signal: opts.signal });
    await rename(`${base}.tmp`, `${base}.docx`);
    await writeFile(`${base}.json`, JSON.stringify({ fileName }));
    return { fileId, fileName };
  }

  async get(fileId: string, opts: { signal?: AbortSignal }): Promise<StoredFile | null> {
    if (!/^[a-f0-9]{64}$/.test(fileId)) return null;
    try {
      const base = join(this.dir, fileId);
      const bytes = new Uint8Array(await readFile(`${base}.docx`, { signal: opts.signal }));
      const meta = JSON.parse(await readFile(`${base}.json`, 'utf8')) as { fileName: string };
      return { fileId, fileName: meta.fileName, bytes };
    } catch {
      return null;
    }
  }
}
