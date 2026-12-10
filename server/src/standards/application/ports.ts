import type { Standard } from '../domain/standard.ts';

export interface StandardRepository {
  /** Refuses to overwrite an approved standard (BR-24a). */
  save(standard: Standard, opts: { signal?: AbortSignal }): Promise<void>;
  get(id: string, opts: { signal?: AbortSignal }): Promise<Standard | null>;
  list(opts: { signal?: AbortSignal }): Promise<Standard[]>;
}
