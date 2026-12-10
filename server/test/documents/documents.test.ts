import { describe, expect, it } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  findLiteral,
  readPackage,
  verifyGenerated,
  writeDocument,
  type DocxPackage,
  type TextEdit,
} from '../../src/documents/index.ts';
import { PALMETTO_TO_BAYSIDE, readSample } from '../fixtures/samples.ts';

const BAYSIDE_TITLE = 'Subcontract NB-2026-047-SC-006';
const BAYSIDE_FILE = 'Subcontract NB-2026-047-SC-006 - Bayside Concrete Co.docx';

function mustRead(bytes: Uint8Array): DocxPackage {
  const r = readPackage(bytes);
  if (!r.ok) throw new Error(r.error.code);
  return r.value;
}

function baysideEdits(pkg: DocxPackage): TextEdit[] {
  return PALMETTO_TO_BAYSIDE.flatMap(([from, to]) => {
    const found = findLiteral(pkg, from);
    expect(found.split, `"${from}" split across runs`).toEqual([]);
    expect(found.occurrences.length, `"${from}" not found`).toBeGreaterThan(0);
    return found.occurrences.map((o) => ({ ...o, value: to }));
  });
}

function generateBayside() {
  const baseline = mustRead(readSample('palmetto'));
  const edits = baysideEdits(baseline);
  const written = writeDocument(baseline, edits, BAYSIDE_TITLE);
  if (!written.ok) throw new Error(written.error.code);
  return { baseline, edits, bytes: written.value };
}

const oldValues = PALMETTO_TO_BAYSIDE.map(([from]) => from).filter((v) => v !== '05/11/2026');

function verify(baseline: DocxPackage, edits: TextEdit[], bytes: Uint8Array, fileName = BAYSIDE_FILE) {
  return verifyGenerated({
    baseline,
    edits,
    expectedTitle: BAYSIDE_TITLE,
    bytes,
    oldValues,
    authorisedReuse: [],
    fileName,
  });
}

function mutate(bytes: Uint8Array, part: string, change: (xml: string) => string): Uint8Array {
  const entries = unzipSync(bytes);
  entries[part] = strToU8(change(strFromU8(entries[part]!)));
  return zipSync(entries);
}

describe('documents: reading', () => {
  it.each(['gulfstream', 'palmetto', 'summit'] as const)(
    'reads %s and finds body, header and footer',
    (key) => {
      const pkg = mustRead(readSample(key));
      expect(pkg.textParts).toEqual(['word/document.xml', 'word/footer1.xml', 'word/header1.xml']);
    },
  );

  it('rejects bytes that are not a Word package', () => {
    const r = readPackage(strToU8('hello'));
    expect(r.ok ? null : r.error.code).toBe('document.not_docx');
  });

  it('rejects a part with a DTD or entity declaration', () => {
    const bad = mutate(readSample('palmetto'), 'word/document.xml', (x) =>
      x.replace(/^<\?xml[^>]*\?>/, '$&<!DOCTYPE x [<!ENTITY e "x">]>'),
    );
    expect(strFromU8(unzipSync(bad)['word/document.xml']!)).toContain('<!DOCTYPE');
    const r = readPackage(bad);
    expect(r.ok ? null : r.error.code).toBe('document.dtd_rejected');
  });

  it('rejects a package with too many entries', () => {
    const entries: Record<string, Uint8Array> = {};
    for (let i = 0; i < 400; i++) entries[`x/${i}.xml`] = strToU8('<a/>');
    const r = readPackage(zipSync(entries));
    expect(r.ok ? null : r.error.code).toBe('document.too_many_entries');
  });

  it('reports a value split across runs instead of guessing', () => {
    const split = mutate(readSample('palmetto'), 'word/document.xml', (x) =>
      x.replace(
        /<w:r>((?:<w:rPr>(?:(?!<\/w:rPr>).)*<\/w:rPr>)?)<w:t>NB-2026-047-SC-005<\/w:t><\/w:r>/,
        '<w:r>$1<w:t>NB-2026-047-</w:t></w:r><w:r>$1<w:t>SC-005</w:t></w:r>',
      ),
    );
    const found = findLiteral(mustRead(split), 'NB-2026-047-SC-005');
    expect(found.split).toEqual([{ part: 'word/document.xml', paragraph: 12 }]);
  });
});

describe('documents: write and verify (ADR 0003)', () => {
  it('Palmetto -> Bayside passes every level and changes only the four expected parts', () => {
    const { baseline, edits, bytes } = generateBayside();
    const report = verify(baseline, edits, bytes);
    expect(report.problems).toEqual([]);
    expect(report.passed).toBe(true);
    expect(report.levels).toEqual({
      textual: true,
      structural: true,
      formatting: true,
      properties: true,
      leftovers: true,
    });
    expect(report.changedParts).toEqual([
      'docProps/core.xml',
      'word/document.xml',
      'word/footer1.xml',
      'word/header1.xml',
    ]);
  });

  it('same input gives the same package and content fingerprints', () => {
    const a = generateBayside();
    const b = generateBayside();
    const ra = verify(a.baseline, a.edits, a.bytes);
    const rb = verify(b.baseline, b.edits, b.bytes);
    expect(ra.packageSha256).toBe(rb.packageSha256);
    expect(ra.contentFingerprint).toBe(rb.contentFingerprint);
  });

  it('escapes special characters and reads them back', () => {
    const baseline = mustRead(readSample('palmetto'));
    const special = `Bayside & Sons <Co.> "Q" 'A'`;
    const edits = baysideEdits(baseline).map((e) =>
      e.value === 'Bayside Concrete Co.' ? { ...e, value: special } : e,
    );
    const written = writeDocument(baseline, edits, BAYSIDE_TITLE);
    expect(written.ok).toBe(true);
    if (!written.ok) return;
    const report = verify(baseline, edits, written.value);
    expect(report.problems).toEqual([]);
  });

  it('refuses text that cannot be written as XML, such as a control character (regression: review 2026-12-10)', () => {
    const baseline = mustRead(readSample('palmetto'));
    // U+000B is what Word puts on the clipboard for a manual line break.
    const edits = baysideEdits(baseline).map((e) =>
      e.value === 'Bayside Concrete Co.' ? { ...e, value: 'Bayside\u000BConcrete Co.' } : e,
    );
    const written = writeDocument(baseline, edits, BAYSIDE_TITLE);
    expect(written.ok).toBe(false);
    if (!written.ok) expect(written.error.code).toBe('document.invalid_text');
    const title = writeDocument(baseline, baysideEdits(baseline), 'Subcontract \u0001');
    expect(title.ok).toBe(false);
  });

  it('a change to fixed wording fails the textual level', () => {
    const { baseline, edits, bytes } = generateBayside();
    const tampered = mutate(bytes, 'word/document.xml', (x) =>
      x.replace('Time is of the essence.', 'Time is not of the essence.'),
    );
    const report = verify(baseline, edits, tampered);
    expect(report.passed).toBe(false);
    expect(report.levels.textual).toBe(false);
  });

  it('a formatting change outside the blanks fails the formatting level only', () => {
    const { baseline, edits, bytes } = generateBayside();
    const tampered = mutate(bytes, 'word/document.xml', (x) => x.replace('<w:rPr>', '<w:rPr><w:i/>'));
    const report = verify(baseline, edits, tampered);
    expect(report.levels.textual).toBe(true);
    expect(report.levels.formatting).toBe(false);
    expect(report.passed).toBe(false);
  });

  it('an added part fails the structural level', () => {
    const { baseline, edits, bytes } = generateBayside();
    const entries = unzipSync(bytes);
    entries['word/extra.xml'] = strToU8('<a/>');
    const report = verify(baseline, edits, zipSync(entries));
    expect(report.levels.structural).toBe(false);
  });

  it('an old title left in the properties fails properties and leftovers', () => {
    const baseline = mustRead(readSample('palmetto'));
    const edits = baysideEdits(baseline);
    const written = writeDocument(baseline, edits, null);
    if (!written.ok) throw new Error(written.error.code);
    const report = verify(baseline, edits, written.value);
    expect(report.levels.properties).toBe(false);
    expect(report.leftovers).toContainEqual({ value: 'NB-2026-047-SC-005', where: 'docProps/core.xml' });
  });

  it('an old value in the file name is a leftover; whole values only', () => {
    const { baseline, edits, bytes } = generateBayside();
    const report = verify(baseline, edits, bytes, 'Subcontract NB-2026-047-SC-005.docx');
    expect(report.leftovers).toEqual([{ value: 'NB-2026-047-SC-005', where: 'file name' }]);
    // The project number NB-2026-047 inside NB-2026-047-SC-006 is not a whole-value match.
    const reuse = verifyGenerated({
      baseline,
      edits,
      expectedTitle: BAYSIDE_TITLE,
      bytes,
      oldValues: ['NB-2026-047'],
      authorisedReuse: ['NB-2026-047'],
      fileName: BAYSIDE_FILE,
    });
    expect(reuse.leftovers).toEqual([]);
  });

  it('refuses an edit that does not match the baseline text', () => {
    const baseline = mustRead(readSample('palmetto'));
    const r = writeDocument(
      baseline,
      [{ part: 'word/document.xml', node: 0, start: 0, end: 999, value: 'x' }],
      BAYSIDE_TITLE,
    );
    expect(r.ok ? null : r.error.code).toBe('document.edit_out_of_range');
  });
});

describe('documents: leftover search fails closed', () => {
  it('finds an old value at the end of a footer run followed by a tab when the writer skipped that place', () => {
    const baseline = mustRead(readSample('palmetto'));
    const plan = baysideEdits(baseline);
    const skipped = plan.filter((e) => e.part !== 'word/footer1.xml');
    const written = writeDocument(baseline, skipped, BAYSIDE_TITLE);
    if (!written.ok) throw new Error(written.error.code);
    const report = verify(baseline, plan, written.value);
    expect(report.levels.textual).toBe(false);
    expect(report.leftovers).toContainEqual({
      value: 'Palmetto Drywall & Framing Co.',
      where: 'word/footer1.xml',
    });
  });
});

describe('documents: leftovers next to identical fixed wording', () => {
  it('should not flag an old value that the baseline also holds as fixed wording, but flag one more', () => {
    const baseline = mustRead(readSample('palmetto'));
    const edits = baysideEdits(baseline);
    const written = writeDocument(baseline, edits, BAYSIDE_TITLE);
    if (!written.ok) throw new Error(written.error.code);
    // "Operations" is fixed wording in "Vice President of Operations": it is allowed where the baseline has it.
    const clean = verifyGenerated({
      baseline,
      edits,
      expectedTitle: BAYSIDE_TITLE,
      bytes: written.value,
      oldValues: ['Operations'],
      authorisedReuse: [],
      fileName: BAYSIDE_FILE,
    });
    expect(clean.leftovers).toEqual([]);
    // One extra appearance beyond the fixed wording is a leftover.
    const extra = mutate(written.value, 'word/footer1.xml', (x) =>
      x.replace('Bayside Concrete Co.', 'Bayside Concrete Co. Operations'),
    );
    const r = verifyGenerated({
      baseline,
      edits,
      expectedTitle: BAYSIDE_TITLE,
      bytes: extra,
      oldValues: ['Operations'],
      authorisedReuse: [],
      fileName: BAYSIDE_FILE,
    });
    expect(r.leftovers).toEqual([{ value: 'Operations', where: 'word/footer1.xml' }]);
  });
});
