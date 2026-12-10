import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SuperDocClient } from '@superdoc/sdk';
import { readPackage, writeDocument } from '../../src/documents/index.ts';
import { confirmSensitiveTerm, createContract, setValues } from '../../src/contracts/domain/contract.ts';
import { planGeneration } from '../../src/contracts/domain/generation.ts';
import { readSample, SAMPLE_NAMES } from '../fixtures/samples.ts';
import { approvedStandard, BAYSIDE, unwrap } from '../support/standards.ts';

// SC5 / ADR 0003: a second, independent reader opens the generated file. Development dependency only.
describe('reopen with the SuperDoc SDK (SC5)', () => {
  it('should open the generated Bayside file and read the new values in body and title', async () => {
    const at = new Date('2026-12-10T14:10:00Z');
    const std = approvedStandard('palmetto');
    let c = unwrap(createContract(std, 'c1', at));
    c = unwrap(
      setValues(
        c,
        std,
        [
          ...Object.entries(BAYSIDE.typed).map(([field, value]) => ({
            field,
            value,
            origin: 'typed' as const,
          })),
          ...Object.entries(BAYSIDE.reused).map(([field, value]) => ({
            field,
            value,
            origin: 'reused_from_file' as const,
            sourceFile: SAMPLE_NAMES.palmetto,
          })),
          { field: 'selling_company_notice_recipient', value: '', origin: 'same_as_signer' as const },
        ],
        at,
      ),
    );
    c = unwrap(confirmSensitiveTerm(c, std, 'retainage_percentage', '5', at));
    const plan = planGeneration(std, c);
    const bytes = unwrap(writeDocument(unwrap(readPackage(readSample('palmetto'))), plan.edits, plan.title));

    const dir = mkdtempSync(join(tmpdir(), 'cc-reopen-'));
    const path = join(dir, plan.fileName);
    writeFileSync(path, bytes);

    const client = new SuperDocClient({ stateDir: join(dir, 'superdoc-state') });
    try {
      await client.connect();
      const doc = await client.open({ doc: path });
      const body = await doc.getText();
      const props = await doc.documentProperties.get();
      await doc.close({ discard: true });
      expect(body).toContain('Bayside Concrete Co.');
      expect(body).toContain('Six Hundred Thirty-Eight Thousand and 00/100 Dollars');
      expect(body).not.toContain('Palmetto');
      expect(props.title).toBe('Subcontract NB-2026-047-SC-006');
    } finally {
      await client.dispose();
    }
  }, 60_000);
});
