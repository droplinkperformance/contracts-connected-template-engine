import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Tiny helper for JSON aggregates on the volume (temp file then rename). Not a repository port. */
export class JsonDocuments<T> {
  private readonly dir: string;
  constructor(dataDir: string, collection: string) {
    this.dir = join(dataDir, collection);
  }
  private path(id: string) {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error('invalid id');
    return join(this.dir, `${id}.json`);
  }
  async write(id: string, value: T): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    const p = this.path(id);
    await writeFile(`${p}.tmp`, JSON.stringify(value));
    await rename(`${p}.tmp`, p);
  }
  async read(id: string): Promise<T | null> {
    try {
      return JSON.parse(await readFile(this.path(id), 'utf8')) as T;
    } catch {
      return null;
    }
  }
  async list(): Promise<T[]> {
    try {
      const names = (await readdir(this.dir)).filter((n) => n.endsWith('.json'));
      return Promise.all(names.map(async (n) => JSON.parse(await readFile(join(this.dir, n), 'utf8')) as T));
    } catch {
      return [];
    }
  }
}
