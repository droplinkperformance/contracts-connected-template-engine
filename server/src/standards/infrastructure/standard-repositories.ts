import { JsonDocuments } from '../../shared/infrastructure/json-documents.ts';
import type { StandardRepository } from '../application/ports.ts';
import type { Standard } from '../domain/standard.ts';

export class ApprovedStandardImmutable extends Error {}

export class FileStandardRepository implements StandardRepository {
  private readonly docs: JsonDocuments<Standard>;
  constructor(dataDir: string) {
    this.docs = new JsonDocuments<Standard>(dataDir, 'standards');
  }
  async save(standard: Standard) {
    const existing = await this.docs.read(standard.id);
    if (existing?.status === 'approved') throw new ApprovedStandardImmutable(standard.id);
    await this.docs.write(standard.id, standard);
  }
  get(id: string) {
    return this.docs.read(id);
  }
  list() {
    return this.docs.list();
  }
}

export class InMemoryStandardRepository implements StandardRepository {
  private readonly items = new Map<string, Standard>();
  async save(standard: Standard) {
    if (this.items.get(standard.id)?.status === 'approved') throw new ApprovedStandardImmutable(standard.id);
    this.items.set(standard.id, structuredClone(standard));
  }
  async get(id: string) {
    const s = this.items.get(id);
    return s ? structuredClone(s) : null;
  }
  async list() {
    return [...this.items.values()].map((s) => structuredClone(s));
  }
}
