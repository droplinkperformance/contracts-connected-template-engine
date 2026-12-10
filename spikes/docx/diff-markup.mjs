// Usage: node diff-markup.mjs <a.docx> <b.docx> <part>   Shows how the markup of one part differs (tags only, text removed).
import { readFileSync } from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';
const [a, b, part] = process.argv.slice(2);
const tags = (p) => strFromU8(unzipSync(readFileSync(p))[part]).replace(/>[^<]+</g, '><').match(/<[^>]+>/g);
const ta = tags(a), tb = tags(b);
const hist = (t) => t.reduce((m, x) => (m.set(x, (m.get(x) || 0) + 1), m), new Map());
const ha = hist(ta), hb = hist(tb); const rows = [];
for (const k of new Set([...ha.keys(), ...hb.keys()])) { const d = (hb.get(k) || 0) - (ha.get(k) || 0); if (d) rows.push([d, k]); }
rows.sort((x, y) => Math.abs(y[0]) - Math.abs(x[0]));
console.log(`${part}: tags ${ta.length} -> ${tb.length}; distinct tag differences: ${rows.length}`);
for (const [d, k] of rows.slice(0, 14)) console.log(`  ${d > 0 ? '+' : ''}${d}  ${k.slice(0, 230)}`);
