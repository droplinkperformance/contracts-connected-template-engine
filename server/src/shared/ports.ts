export interface StoredFile {
  readonly fileId: string;
  readonly fileName: string;
  readonly bytes: Uint8Array;
}

/** Files stored by content fingerprint (ADR 0005). Written before any aggregate that refers to them. */
export interface FileStore {
  put(
    fileName: string,
    bytes: Uint8Array,
    opts: { signal?: AbortSignal },
  ): Promise<{ fileId: string; fileName: string }>;
  get(fileId: string, opts: { signal?: AbortSignal }): Promise<StoredFile | null>;
}

export interface Clock {
  now(): Date;
}

export interface IdGenerator {
  next(): string;
}

export interface HandlerOptions {
  readonly signal?: AbortSignal;
}
