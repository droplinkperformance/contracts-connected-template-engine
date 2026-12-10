import { sha256 } from '../../src/documents/index.ts';
import type { Adapters } from '../../src/composition-root.ts';
import type { FileStore, StoredFile } from '../../src/shared/ports.ts';
import { InMemoryStandardRepository } from '../../src/standards/infrastructure/standard-repositories.ts';
import { directWriter, InMemoryContractRepository } from '../../src/contracts/infrastructure/adapters.ts';
import { InMemoryDeliveryRepository, MemoryOutbox } from '../../src/delivery/infrastructure/adapters.ts';

export class InMemoryFileStore implements FileStore {
  readonly items = new Map<string, StoredFile>();
  async put(fileName: string, bytes: Uint8Array) {
    const fileId = sha256(bytes);
    this.items.set(fileId, { fileId, fileName, bytes });
    return { fileId, fileName };
  }
  async get(fileId: string) {
    return this.items.get(fileId) ?? null;
  }
}

export function memoryAdapters(now = new Date('2026-12-10T14:00:00Z')): Adapters {
  let n = 0;
  return {
    files: new InMemoryFileStore(),
    standards: new InMemoryStandardRepository(),
    contracts: new InMemoryContractRepository(),
    writer: directWriter,
    clock: { now: () => now },
    ids: { next: () => `id-${++n}` },
    deliveries: new InMemoryDeliveryRepository(),
    email: new MemoryOutbox(),
  };
}
