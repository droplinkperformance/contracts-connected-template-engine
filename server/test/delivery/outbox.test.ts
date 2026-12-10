import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { OutboxEmailProvider } from '../../src/delivery/infrastructure/adapters.ts';
import type { DeliveryMessage } from '../../src/delivery/domain/delivery.ts';

const message = (email: string, fictional = true) =>
  ({
    to: { name: 'Luis Ferreira', email, fictional },
    subject: 'Subcontract NB-2026-047-SC-006 for signature',
    body: 'Hello',
    attachment: { fileId: 'f1', fileName: 'a.docx' },
  }) as DeliveryMessage;

let dir = '';
afterEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
});

describe('OutboxEmailProvider (BR-46)', () => {
  it('should write the message to the local outbox and nowhere else', async () => {
    dir = await mkdtemp(join(tmpdir(), 'cc-outbox-'));
    await new OutboxEmailProvider(dir).send(message('luis.ferreira@bayside-concrete-co.example'));
    const files = await readdir(join(dir, 'outbox'));
    expect(files).toHaveLength(1);
    expect(JSON.parse(await readFile(join(dir, 'outbox', files[0]!), 'utf8')).subject).toContain(
      'NB-2026-047',
    );
  });

  it('should refuse a recipient that is not fictional', async () => {
    dir = await mkdtemp(join(tmpdir(), 'cc-outbox-'));
    await expect(new OutboxEmailProvider(dir).send(message('luis@bayside.com'))).rejects.toThrow(/fictional/);
  });
});
