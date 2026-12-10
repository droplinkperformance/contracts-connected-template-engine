import { strFromU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { appError, err, ok, type Result } from '../../shared/result.ts';

/** A Word package read safely. Entry names are only map keys, never file-system paths. */
export interface DocxPackage {
  readonly entries: ReadonlyMap<string, Uint8Array>;
  /** Entry names in their original order (kept when writing). */
  readonly names: readonly string[];
  /** Body, headers and footers, sorted by name. */
  readonly textParts: readonly string[];
}

export const PACKAGE_LIMITS = {
  maxEntries: 300,
  maxEntryBytes: 25 * 1024 * 1024,
  maxTotalBytes: 60 * 1024 * 1024,
} as const;

const TEXT_PART = /^word\/(document|header\d+|footer\d+)\.xml$/;
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];
const FIXED_MTIME = new Date('2000-01-01T00:00:00Z');

class LimitExceeded extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

export function readPackage(bytes: Uint8Array): Result<DocxPackage> {
  if (bytes.length < 4 || ZIP_SIGNATURE.some((b, i) => bytes[i] !== b)) {
    return err(appError('document.not_docx', 'This file is not a Word document (.docx).'));
  }
  let raw: Record<string, Uint8Array>;
  let count = 0;
  let total = 0;
  try {
    raw = unzipSync(bytes, {
      filter: (file) => {
        count += 1;
        total += file.originalSize;
        if (count > PACKAGE_LIMITS.maxEntries) throw new LimitExceeded('document.too_many_entries');
        if (file.originalSize > PACKAGE_LIMITS.maxEntryBytes || total > PACKAGE_LIMITS.maxTotalBytes) {
          throw new LimitExceeded('document.too_large');
        }
        return true;
      },
    });
  } catch (e) {
    if (e instanceof LimitExceeded)
      return err(appError(e.code, 'This Word file is too large or too complex to read.'));
    return err(appError('document.unreadable', 'This Word file cannot be read.'));
  }
  const names = Object.keys(raw);
  const actualTotal = names.reduce((n, k) => n + raw[k]!.length, 0);
  if (actualTotal > PACKAGE_LIMITS.maxTotalBytes) {
    return err(appError('document.too_large', 'This Word file is too large or too complex to read.'));
  }
  if (!raw['[Content_Types].xml'] || !raw['word/document.xml']) {
    return err(appError('document.not_docx', 'This file is not a Word document (.docx).'));
  }
  for (const name of names) {
    if (!/\.(xml|rels)$/i.test(name)) continue;
    if (/<!DOCTYPE|<!ENTITY/i.test(strFromU8(raw[name]!))) {
      return err(
        appError('document.dtd_rejected', 'This Word file contains declarations that are not allowed.'),
      );
    }
  }
  const entries = new Map(names.map((n) => [n, raw[n]!] as const));
  return ok({ entries, names, textParts: names.filter((n) => TEXT_PART.test(n)).sort() });
}

/** Same entries in, same bytes out: fixed timestamps and the original entry order. */
export function writePackage(names: readonly string[], entries: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const zippable: Zippable = {};
  for (const name of names) zippable[name] = [entries.get(name)!, { mtime: FIXED_MTIME, level: 6 }];
  return zipSync(zippable);
}

export const partText = (pkg: DocxPackage, name: string): string =>
  strFromU8(pkg.entries.get(name) ?? new Uint8Array());
