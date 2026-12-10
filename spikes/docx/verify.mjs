// Usage: node verify.mjs <baseline.docx> <output.docx> [--escape]
// Reads the generated file itself and reports C1..C7. Exit code 1 if any check fails.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { unzipSync, strFromU8 } from 'fflate';
import { MAP, MUST_STAY, PROJECT_NUMBER, ESCAPE_VALUE } from './values.mjs';

const [basePath, outPath, flag] = process.argv.slice(2);
const sha = (u8) => createHash('sha256').update(u8).digest('hex').slice(0, 12);
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const base = unzipSync(readFileSync(basePath));
const out = unzipSync(readFileSync(outPath));
const map = flag === '--escape' ? MAP.map(([o, n]) => (o === 'Palmetto Drywall & Framing Co.' ? [o, ESCAPE_VALUE] : [o, n])) : MAP;
let failed = false;
const fail = (c, msg) => { failed = true; console.log(`  FAIL ${c}: ${msg}`); };
const ok = (c, msg) => console.log(`  ok   ${c}: ${msg}`);

// C1 parts
const names = [...new Set([...Object.keys(base), ...Object.keys(out)])];
const changed = names.filter((n) => base[n] && out[n] && sha(base[n]) !== sha(out[n]));
const added = names.filter((n) => !base[n]); const removed = names.filter((n) => !out[n]);
console.log(`C1 parts: ${Object.keys(base).length} -> ${Object.keys(out).length}; changed=[${changed}] added=[${added}] removed=[${removed}]`);

const TEXT_PARTS = ['word/document.xml', 'word/header1.xml', 'word/footer1.xml'];
const paragraphs = (xml) => [...xml.matchAll(/<w:p[ >].*?<\/w:p>/gs)].map((m) =>
  [...m[0].matchAll(/<w:t(?: [^>]*)?>(.*?)<\/w:t>|<w:tab\/>/gs)].map((t) => (t[0] === '<w:tab/>' ? '\t' : unesc(t[1]))).join(''));
const skeleton = (xml) => xml.replace(/(<w:t(?: [^>]*)?>)(.*?)(<\/w:t>)/gs, '<w:t></w:t>').replace(/<w:t(?: [^>]*)?\/>/g, '<w:t></w:t>');
const fields = (xml) => (xml.match(/<w:fldChar[^>]*>|<w:instrText[^>]*>.*?<\/w:instrText>/gs) || []).join('');
const expected = (s) => map.reduce((acc, [o, n]) => acc.split(o).join(n), s);

for (const part of TEXT_PARTS) {
  if (!out[part]) { fail('C2', `${part} missing`); continue; }
  const bx = strFromU8(base[part]); const ox = strFromU8(out[part]);
  // C2 textual: output text must equal baseline text with only the mapped values replaced
  const bp = paragraphs(bx).map(expected); const op = paragraphs(ox);
  const diffs = []; for (let i = 0; i < Math.max(bp.length, op.length); i++) if (bp[i] !== op[i]) diffs.push(i);
  diffs.length ? fail('C2', `${part} text differs in paragraphs [${diffs}] e.g. expected=${JSON.stringify(bp[diffs[0]])?.slice(0, 160)} got=${JSON.stringify(op[diffs[0]])?.slice(0, 160)}`)
    : ok('C2', `${part} text = baseline with only mapped values replaced (${op.length} paragraphs)`);
  // C3 structural + formatting markup
  sha(Buffer.from(skeleton(bx))) === sha(Buffer.from(skeleton(ox))) ? ok('C3', `${part} markup outside text is byte-identical`)
    : fail('C3', `${part} markup changed (bytes ${bx.length} -> ${ox.length}, runs ${(bx.match(/<w:r[ >]/g) || []).length} -> ${(ox.match(/<w:r[ >]/g) || []).length})`);
  // C4 fields
  fields(bx) === fields(ox) ? ok('C4', `${part} field markup unchanged (${(fields(bx).match(/<w:fldChar/g) || []).length} fldChar)`) : fail('C4', `${part} field markup changed`);
}
// C5 escaping: every XML part must still be well-formed around the special value
if (flag === '--escape') {
  const f = strFromU8(out['word/footer1.xml'] || new Uint8Array());
  const raw = f.includes('Bayside Concrete &amp; Sons &lt;Co.&gt;'); const readsBack = paragraphs(f).join('|').includes(ESCAPE_VALUE);
  raw && readsBack ? ok('C5', 'special characters escaped in XML and read back identical') : fail('C5', `escaped=${raw} readsBack=${readsBack}`);
}
// C6 must-stay occurrences (counted over visible text of all text parts)
const allText = (pkg) => TEXT_PARTS.map((p) => (pkg[p] ? paragraphs(strFromU8(pkg[p])).join('\n') : '')).join('\n');
const count = (hay, needle) => hay.split(needle).length - 1;
const bt = allText(base), ot = allText(out);
for (const v of MUST_STAY) count(bt, v) === count(ot, v) ? null : fail('C6', `"${v}" ${count(bt, v)} -> ${count(ot, v)}`);
const standalone = (t) => (t.match(new RegExp(`${PROJECT_NUMBER}(?!-SC-)`, 'g')) || []).length;
standalone(bt) === standalone(ot) ? ok('C6', `must-stay values unchanged; standalone ${PROJECT_NUMBER} ${standalone(bt)} -> ${standalone(ot)}`) : fail('C6', `standalone ${PROJECT_NUMBER} ${standalone(bt)} -> ${standalone(ot)}`);
// C7 leftovers in every part (raw and unescaped), including docProps
let left = 0;
for (const [name, data] of Object.entries(out)) {
  if (!/\.(xml|rels)$/.test(name)) continue;
  const s = strFromU8(data); const u = unesc(s);
  for (const [o, n] of map) { if (n.includes(o)) continue; const c = count(u, o); if (c) { left += c; fail('C7', `leftover "${o}" x${c} in ${name}`); } }
}
if (!left) ok('C7', 'no old deal value in any XML part');
const title = unesc((strFromU8(out['docProps/core.xml'] || new Uint8Array()).match(/<dc:title>(.*?)<\/dc:title>/) || [])[1] || '(none)');
console.log(`  info core.xml: title="${title}" ; core changed=${changed.includes('docProps/core.xml')} app changed=${changed.includes('docProps/app.xml')}`);
console.log(failed ? 'RESULT: FAIL' : 'RESULT: PASS');
process.exit(failed ? 1 : 0);
