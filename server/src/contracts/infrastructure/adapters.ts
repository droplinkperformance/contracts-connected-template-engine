import { writeDocument } from '../../documents/index.ts';
import { JsonDocuments } from '../../shared/infrastructure/json-documents.ts';
import type { StandardRepository } from '../../standards/index.ts';
import type { ApprovedStandards, ContractRepository, DocumentWriter } from '../application/ports.ts';
import type { Contract } from '../domain/contract.ts';

export class FileContractRepository implements ContractRepository {
  private readonly docs: JsonDocuments<Contract>;
  constructor(dataDir: string) {
    this.docs = new JsonDocuments<Contract>(dataDir, 'contracts');
  }
  save(contract: Contract) {
    return this.docs.write(contract.id, contract);
  }
  get(id: string) {
    return this.docs.read(id);
  }
  list() {
    return this.docs.list();
  }
}

export class InMemoryContractRepository implements ContractRepository {
  private readonly items = new Map<string, Contract>();
  async save(contract: Contract) {
    this.items.set(contract.id, structuredClone(contract));
  }
  async get(id: string) {
    const c = this.items.get(id);
    return c ? structuredClone(c) : null;
  }
  async list() {
    return [...this.items.values()].map((c) => structuredClone(c));
  }
}

export class ApprovedStandardsFromRepository implements ApprovedStandards {
  private readonly standards: StandardRepository;
  constructor(standards: StandardRepository) {
    this.standards = standards;
  }
  async get(id: string, opts: { signal?: AbortSignal }) {
    const s = await this.standards.get(id, opts);
    return s?.status === 'approved' ? s : null;
  }
}

export const directWriter: DocumentWriter = { write: writeDocument };
