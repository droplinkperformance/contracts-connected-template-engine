// E5: direct edit of the Word XML. Only text inside <w:t> and dc:title are touched.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import { BASELINE, MAP, ESCAPE_VALUE, TAG } from './values.mjs';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
function generate(map, outPath) {
  const pkg = unzipSync(readFileSync(BASELINE));
  let touchedNodes = 0;
  for (const part of ['word/document.xml', 'word/header1.xml', 'word/footer1.xml']) {
    const xml = strFromU8(pkg[part]).replace(/(<w:t(?: [^>]*)?>)(.*?)(<\/w:t>)/gs, (all, open, text, close) => {
      const before = unesc(text); const after = map.reduce((acc, [o, n]) => acc.split(o).join(n), before);
      if (after === before) return all; // untouched nodes keep their original bytes
      touchedNodes++; return open + esc(after) + close;
    });
    pkg[part] = strToU8(xml);
  }
  const numberPair = map.find(([o]) => o === 'NB-2026-047-SC-005');
  pkg['docProps/core.xml'] = strToU8(strFromU8(pkg['docProps/core.xml']).replace(/<dc:title>(.*?)<\/dc:title>/, (_, t) => `<dc:title>${esc(unesc(t).split(numberPair[0]).join(numberPair[1]))}</dc:title>`));
  // fixed timestamp and original entry order: same input gives the same package bytes
  const entries = {}; for (const [name, data] of Object.entries(pkg)) entries[name] = [data, { mtime: new Date('2000-01-01T00:00:00Z'), level: 6 }];
  const bytes = zipSync(entries); writeFileSync(outPath, bytes);
  return { outPath, touchedNodes, sha: createHash('sha256').update(bytes).digest('hex').slice(0, 16), size: bytes.length };
}
const a = generate(MAP, `out/direct-bayside${TAG}.docx`);
const b = generate(MAP, `out/direct-bayside-again${TAG}.docx`);
const escMap = MAP.map(([o, n]) => (o === 'Palmetto Drywall & Framing Co.' ? [o, ESCAPE_VALUE] : [o, n]));
const c = generate(escMap, `out/direct-escape${TAG}.docx`);
console.log(JSON.stringify({ a, b, c, deterministicPackage: a.sha === b.sha }, null, 1));
