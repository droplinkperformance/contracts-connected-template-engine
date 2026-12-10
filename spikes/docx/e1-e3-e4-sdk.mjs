// E1 open, E3 replace (header and footer first, then body), E4 properties, E2 unchanged round trip.
import { SuperDocClient } from '@superdoc/sdk';
import { BASELINE, SAMPLES, MAP, ESCAPE_VALUE, TAG } from './values.mjs';

const j = (v, n = 700) => { const s = JSON.stringify(v); return s && s.length > n ? s.slice(0, n) + '…' : s; };
const step = async (name, fn) => { const t = Date.now(); try { const r = await fn(); console.log(`[ok ${Date.now() - t}ms] ${name}: ${j(r)}`); return r; } catch (e) { console.log(`[ERR ${Date.now() - t}ms] ${name}: ${e?.code ?? ''} ${String(e?.message ?? e).slice(0, 500)}`); return undefined; } };
const escapeMode = process.argv.includes('--escape');
const map = escapeMode ? MAP.map(([o, n]) => (o === 'Palmetto Drywall & Framing Co.' ? [o, ESCAPE_VALUE] : [o, n])) : MAP;

const client = new SuperDocClient({ user: { name: 'spike', email: 'spike@example.com' } });
try {
  await step('connect', () => client.connect());
  // E1 + E2: open each real file, read text, save unchanged
  if (!escapeMode && !TAG) for (const f of SAMPLES) {
    const name = f.split('/').pop().replace('.docx', '');
    const d = await step(`E1 open ${name}`, async () => { const doc = await client.open({ doc: f }); return doc; });
    if (!d) continue;
    await step(`E1 body text length ${name}`, async () => (await d.getText()).length);
    await step(`E2 save unchanged ${name}`, () => d.save({ out: `out/sdk-roundtrip-${name}.docx`, force: true }));
    await d.close({ discard: true });
  }
  const doc = await client.open({ doc: BASELINE });
  const parts = await step('headerFooters.parts.list', () => doc.headerFooters.parts.list());
  await step('headerFooters.list', () => doc.headerFooters.list());
  const refIds = [...new Set((j(parts, 1e6).match(/rId\d+/g) || []))];
  console.log('refIds seen:', refIds);
  const stories = [...refIds.map((refId) => ({ kind: 'story', storyType: 'headerFooterPart', refId })), { kind: 'story', storyType: 'body' }];
  const report = {};
  for (const story of stories) {
    const label = story.refId ?? 'body';
    await step(`E3 text of ${label}`, async () => (await doc.getText({ in: story })).slice(0, 200));
    for (const [oldV, newV] of map) {
      if (newV.includes(oldV) && oldV !== newV && newV !== '') continue;
      for (let guard = 0; guard < 12; guard++) {
        let m; try { m = await doc.query.match({ in: story, select: { type: 'text', pattern: oldV, mode: 'contains', caseSensitive: true } }); } catch (e) { console.log(`[ERR] match ${label} "${oldV.slice(0, 30)}": ${e?.code ?? ''} ${String(e?.message).slice(0, 300)}`); break; }
        const items = m?.items ?? m?.matches ?? [];
        if (guard === 0 && items.length && !report.__shape) { report.__shape = true; console.log('match result shape:', j(m, 1200)); }
        if (!items.length) break;
        try {
          const r = newV === '' ? await doc.delete({ target: items[0].target }) : await doc.replace({ target: items[0].target, text: newV });
          report[`${label}|${oldV.slice(0, 28)}`] = (report[`${label}|${oldV.slice(0, 28)}`] ?? 0) + 1;
          if (r && r.success === false) { console.log(`[refused] ${label} "${oldV.slice(0, 30)}": ${j(r)}`); break; }
        } catch (e) { console.log(`[ERR] replace ${label} "${oldV.slice(0, 30)}": ${e?.code ?? ''} ${String(e?.message).slice(0, 400)}`); break; }
      }
    }
  }
  console.log('replacements per story|value:', JSON.stringify(report));
  await step('E4 documentProperties.get', () => doc.documentProperties.get());
  await step('E4 documentProperties.update', () => doc.documentProperties.update({ properties: { title: 'Subcontract NB-2026-047-SC-006' } }));
  await step('E4 documentProperties.get after', () => doc.documentProperties.get());
  await step('save', () => doc.save({ out: escapeMode ? 'out/sdk-escape.docx' : `out/sdk-bayside${TAG}.docx`, force: true }));
  await doc.close({ discard: true });
} finally { await client.dispose(); }
