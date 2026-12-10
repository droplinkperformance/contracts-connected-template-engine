import type { Result } from '../../shared/result.ts';
import type { DocxPackage, TextEdit } from '../../documents/index.ts';
import type { Standard } from '../../standards/index.ts';
import type { Contract } from '../domain/contract.ts';

export interface ContractRepository {
  save(contract: Contract, opts: { signal?: AbortSignal }): Promise<void>;
  get(id: string, opts: { signal?: AbortSignal }): Promise<Contract | null>;
  list(opts: { signal?: AbortSignal }): Promise<Contract[]>;
}

/** Read access to approved standards, owned by contracts and implemented over the standards repository. */
export interface ApprovedStandards {
  get(id: string, opts: { signal?: AbortSignal }): Promise<Standard | null>;
}

/** Writes the Word file. The verifier is never injected: it is the trust anchor (ADR 0003). */
export interface DocumentWriter {
  write(baseline: DocxPackage, edits: readonly TextEdit[], title: string | null): Result<Uint8Array>;
}
