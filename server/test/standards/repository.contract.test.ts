import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { StandardRepository } from '../../src/standards/application/ports.ts';
import type { Standard } from '../../src/standards/domain/standard.ts';
import {
  FileStandardRepository,
  InMemoryStandardRepository,
} from '../../src/standards/infrastructure/standard-repositories.ts';

const draft: Standard = {
  id: 's1',
  status: 'draft',
  createdAt: '2026-12-10T14:00:00.000Z',
  files: [],
  baselineFileId: 'f',
  detection: {
    baselineFileId: 'f',
    comparedFileIds: [],
    terms: [],
    titleTemplate: null,
    unsupported: [],
    limits: [],
  },
  decisions: [],
  approval: null,
};

// ADR 0005: every adapter passes the same suite.
describe.each([
  ['in memory', () => new InMemoryStandardRepository()],
  ['file', () => new FileStandardRepository(mkdtempSync(join(tmpdir(), 'cc-std-')))],
] as Array<[string, () => StandardRepository]>)('StandardRepository contract: %s', (_, make) => {
  it('saves, reads and lists', async () => {
    const repo = make();
    await repo.save(draft, {});
    expect(await repo.get('s1', {})).toEqual(draft);
    expect(await repo.list({})).toHaveLength(1);
    expect(await repo.get('missing', {})).toBeNull();
  });

  it('never overwrites an approved standard (BR-24a)', async () => {
    const repo = make();
    await repo.save({ ...draft, status: 'approved' }, {});
    await expect(repo.save({ ...draft, status: 'draft' }, {})).rejects.toThrow();
  });
});
