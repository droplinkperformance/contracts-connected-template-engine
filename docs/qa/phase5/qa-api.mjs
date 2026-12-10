#!/usr/bin/env node
// Phase 5 QA: edge, error and regression cases over HTTP against the running container.
// Usage: node docs/qa/phase5/qa-api.mjs [base-url] [samples-dir]
// Creates its own standard and contracts through the public API (no seed script, no direct file access).
// Prints one line per case: id | case | observed | PASS or FAIL. Exit code 1 if any case fails.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { unzipSync, strFromU8 } from '../../../server/node_modules/fflate/esm/index.mjs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:3100';
const SAMPLES = process.argv[3] ?? 'challenge/docs';
const FILES = [
  'subcontract-gulfstream-mechanical.docx',
  'subcontract-palmetto-drywall.docx',
  'subcontract-summit-ridge-electric.docx',
];
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

let failed = 0;
function check(id, name, pass, observed) {
  if (!pass) failed += 1;
  console.log(`${id} | ${name} | ${observed} | ${pass ? 'PASS' : 'FAIL'}`);
}

async function api(method, path, body) {
  const init = { method, headers: {} };
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const res = await fetch(BASE + path, init);
  const type = res.headers.get('content-type') ?? '';
  const bytes = new Uint8Array(await res.arrayBuffer());
  let json = null;
  if (type.includes('json')) json = JSON.parse(new TextDecoder().decode(bytes));
  return { status: res.status, type, json, bytes, headers: res.headers };
}
const show = (r) => `${r.status}${r.json?.code ? ' ' + r.json.code : ''}`;

async function upload(names) {
  const form = new FormData();
  for (const name of names)
    form.append('files', new Blob([readFileSync(join(SAMPLES, name))], { type: DOCX }), name);
  const res = await fetch(BASE + '/api/files', { method: 'POST', body: form });
  return { status: res.status, json: await res.json() };
}

const BAYSIDE = [
  ['selling_company_name', 'Bayside Concrete Co.'],
  ['selling_company_issuing_office_address', '5100 Gandy Blvd, Tampa, FL 33611'],
  ['selling_company_license_number', 'CGC1533310'],
  ['selling_company_default_signer_name', 'Luis Ferreira'],
  ['selling_company_default_signer_title', 'Owner'],
  ['project_name', 'Lakewood Elementary School Addition'],
  ['scope_contract_number', 'NB-2026-047-SC-006'],
  ['scope_name', 'Concrete'],
  ['scope_description', 'Concrete foundations and slab on grade.'],
  ['scope_amount', '638000.00'],
  ['project_estimated_start_date', '2026-07-13'],
  ['project_estimated_end_date', '2026-11-20'],
  ['effective_date', '2026-06-22'],
].map(([field, value]) => ({ field, value, origin: 'typed' }));
const REUSED = [
  ['project_number', 'NB-2026-047'],
  ['project_location_address', '8800 Lakewood Ranch Road, Sarasota, FL 34240'],
  ['project_owner_name', 'Coastal County School Board'],
].map(([field, value]) => ({ field, value, origin: 'reused_from_file', sourceFile: FILES[1] }));
const SAME_AS_SIGNER = { field: 'selling_company_notice_recipient', value: '', origin: 'same_as_signer' };
const typed = (field, value) => ({ field, value, origin: 'typed' });

const BRIEF_NOTES =
  '**Bayside Concrete Co.** for the **Lakewood Elementary School Addition** project. Scope: concrete foundations and slab on grade. Contract sum: $638,000. Start: July 13, 2026. Completion: November 20, 2026. Signer: Luis Ferreira, Owner. Address: 5100 Gandy Blvd, Tampa, FL 33611. License: CGC1533310.';
const REORDERED_NOTES = `Signed by: Dana Whitlock (President)
Licence #: CGC1599001
Subcontractor: Harbor Glass & Glazing, Inc.
Finish - February 15, 2027
Amount: $245,500.50
Begin: 1 September 2026
Office: 300 Channelside Dr, Tampa, FL 33602
Project: Bayshore Library Renovation
Work: storefront and curtain wall glazing for the reading room`;

const allText = (bytes) =>
  Object.entries(unzipSync(bytes))
    .filter(([name]) => name.endsWith('.xml') || name.endsWith('.rels'))
    .map(([, data]) => strFromU8(data))
    .join('\n');

// ---------- Problem Details ----------
{
  const r = await api('GET', '/api/contracts/does-not-exist');
  check(
    'E-01',
    'Unknown contract gives Problem Details with a correlation id',
    r.status === 404 && r.type.includes('application/problem+json') && !!r.headers.get('x-correlation-id') && !!r.json?.code,
    `${show(r)} type=${r.type} x-correlation-id=${r.headers.get('x-correlation-id') ? 'present' : 'missing'}`,
  );
  const bad = await api('POST', '/api/contracts', { nope: true });
  check('E-02', 'Invalid body is refused with request.invalid', bad.status === 400 && bad.json?.code === 'request.invalid', show(bad));
}

// ---------- Standard: AC-M1, AC-M2 ----------
const one = await upload([FILES[1]]);
const oneStart = await api('POST', '/api/standards', {
  fileIds: one.json.files.map((f) => f.fileId),
  baselineFileId: one.json.files[0].fileId,
});
check('M1-E1', 'A standard from one file is refused (BR-05a)', oneStart.status >= 400 && !!oneStart.json?.code, show(oneStart));

const up = await upload(FILES);
check('M1-01', 'Three sample files are accepted', up.status === 201 && up.json.files.length === 3, `${up.status} files=${up.json.files?.length}`);
const baseline = up.json.files.find((f) => f.fileName === FILES[1]);
const started = await api('POST', '/api/standards', { fileIds: up.json.files.map((f) => f.fileId), baselineFileId: baseline.fileId });
const sid = started.json?.standardId;
check('M1-02', 'A standard draft starts with Palmetto as the baseline', started.status === 201 && !!sid, show(started));

const early = await api('POST', `/api/standards/${sid}/approval`, { wordingConfirmed: true });
check('M2-01', 'Approval is refused while the differing term is unclassified', early.status >= 400 && !!early.json?.code, show(early));

await api('POST', `/api/standards/${sid}/decisions`, { termId: 'retainage_percentage', classification: 'sensitive', field: 'retainage_percentage' });
await api('PUT', `/api/standards/${sid}/standard-values/retainage_percentage`, { value: '10' });
await api('POST', `/api/standards/${sid}/decisions`, { termId: 'selling_company_notice_recipient', classification: 'blank', field: 'selling_company_notice_recipient' });
await api('POST', `/api/standards/${sid}/clear-matches`, {});
const noWording = await api('POST', `/api/standards/${sid}/approval`, { wordingConfirmed: false });
check('M2-02', 'Approval is refused without the wording statement', noWording.status >= 400 && !!noWording.json?.code, show(noWording));
const approved = await api('POST', `/api/standards/${sid}/approval`, { wordingConfirmed: true });
check('M2-03', 'Approval succeeds once both are done', approved.status === 200, show(approved));
const after = await api('POST', `/api/standards/${sid}/decisions`, { termId: 'retainage_percentage', classification: 'fixed', field: null });
check('M1-03', 'An approved standard cannot be changed (BR-24a)', after.status >= 400 && !!after.json?.code, show(after));
const std = await api('GET', `/api/standards/${sid}`);
console.log(`     standard keys: ${Object.keys(std.json ?? {}).join(', ')}`);

// ---------- Contract: AC-M7, AC-M8, AC-M9, N1, N2 ----------
const created = await api('POST', '/api/contracts', { standardId: sid });
const cid = created.json?.contractId;
check('M3-01', 'A contract starts from the approved standard', created.status === 201 && !!cid, show(created));
const c = (method, path, body) => api(method, `/api/contracts/${cid}${path}`, body);
const review = async () => (await c('GET', '/review')).json;

// N1 before any value is stored
{
  const before = JSON.stringify((await c('GET', '')).json);
  const p = await c('POST', '/notes/proposals', { text: BRIEF_NOTES });
  const fields = (p.json?.proposals ?? []).map((x) => x.field);
  console.log(`     first proposal: ${JSON.stringify((p.json?.proposals ?? [])[0])}`);
  const withSource = (p.json?.proposals ?? []).every((x) => typeof x.source === 'string' && x.source.length > 0 && BRIEF_NOTES.replaceAll('**', '').includes(x.source));
  check('N1-01', 'The brief paragraph gives proposals, each with the piece of the notes it came from (markdown asterisks removed)', p.status === 200 && fields.length >= 9 && withSource, `${p.status} proposals=${fields.length} [${fields.join(', ')}]`);
  const unchanged = JSON.stringify((await c('GET', '')).json) === before;
  check('N1-02', 'Nothing is stored before confirmation', unchanged, `contract unchanged=${unchanged}`);
  const r = await c('POST', '/notes/proposals', { text: REORDERED_NOTES });
  const rf = (r.json?.proposals ?? []).map((x) => x.field);
  check('N1-03', 'A reordered paragraph for another deal also gives proposals', r.status === 200 && rf.length >= 5, `${r.status} proposals=${rf.length} [${rf.join(', ')}]`);
  const none = await c('POST', '/notes/proposals', { text: 'We spoke on Tuesday and they seemed happy to go ahead with the usual terms.' });
  check('N1-04', 'Unlabelled prose gives no proposal', none.status === 200 && (none.json?.proposals ?? []).length === 0, `${none.status} proposals=${(none.json?.proposals ?? []).length}`);
}

// Regression f6b0d82: the Deal preview of an empty contract carries no baseline value
{
  const d = await c('GET', '/draft');
  const text = d.status === 200 ? allText(d.bytes) : '';
  const clean = d.status === 200 && !/Palmetto|PALMETTO|412,750|Angela Brooks|CBC1261544|SC-005/.test(text);
  check('R-01', 'Draft preview of an empty contract has no Palmetto value (f6b0d82)', clean, `${d.status} palmetto values found=${!clean}`);
}

// AC-M7: refusals
{
  await c('POST', '/generate');
  const r = await c('POST', '/ready', { reviewed: true });
  const rv = await review();
  check('M7-01', 'Ready is refused while required blanks are empty', r.status >= 400 && !!r.json?.code, `${show(r)} mustFix=${rv?.mustFix}`);
  const s = await c('POST', '/send', { confirmed: true });
  check('N2-E1', 'Send is refused from Draft', s.status >= 400 && !!s.json?.code, show(s));
}
{
  const set = await c('PUT', '/values', { values: [...BAYSIDE, ...REUSED, SAME_AS_SIGNER] });
  await c('POST', '/generate');
  const r = await c('POST', '/ready', { reviewed: true });
  const rv = await review();
  check('M7-02', 'Ready is refused while retainage is unconfirmed', set.status === 200 && r.status >= 400 && !!r.json?.code, `set=${set.status} ready=${show(r)} mustFix=${rv?.mustFix}`);
}
await c('PUT', '/sensitive/retainage_percentage', { value: '5' });
{
  await c('PUT', '/values', { values: [typed('project_estimated_end_date', '2026-07-01')] });
  await c('POST', '/generate');
  const r = await c('POST', '/ready', { reviewed: true });
  const rv = await review();
  check('M7-03', 'Ready is refused when completion precedes start', r.status >= 400 && rv?.mustFix >= 1, `ready=${show(r)} mustFix=${rv?.mustFix}`);
  await c('PUT', '/values', { values: [typed('project_estimated_end_date', '2026-11-20')] });
}
{
  await c('PUT', '/values', { values: [typed('scope_contract_number', 'NB-2026-047-SC-005')] });
  await c('POST', '/generate');
  const r = await c('POST', '/ready', { reviewed: true });
  const rv = await review();
  check('M7-04', "Ready is refused when the number equals an uploaded file's", r.status >= 400 && rv?.mustFix >= 1, `ready=${show(r)} mustFix=${rv?.mustFix}`);
  await c('PUT', '/values', { values: [typed('scope_contract_number', 'NB-2026-047-SC-006')] });
}

// AC-M8
{
  const g = await c('POST', '/generate');
  let rv = await review();
  check('M8-01', '5% against the 10% standard raises one warning to acknowledge', g.status === 200 && rv.mustFix === 0 && rv.toAcknowledge === 1 && rv.canMarkReady === false, `generate=${g.status} mustFix=${rv.mustFix} toAcknowledge=${rv.toAcknowledge} fileCheck.passed=${rv.fileCheck?.passed}`);
  const r = await c('POST', '/ready', { reviewed: true });
  check('M8-02', 'Ready is refused while the warning is open', r.json?.code === 'contracts.warnings_open', show(r));
  const ack = await c('POST', '/acknowledgements', { findingId: 'sensitive_deviation:retainage_percentage' });
  rv = await review();
  check('M8-03', 'The warning can be acknowledged', ack.status === 200 && rv.toAcknowledge === 0 && rv.acknowledgedWarnings?.length === 1, `ack=${ack.status} toAcknowledge=${rv.toAcknowledge} acknowledged=${rv.acknowledgedWarnings?.length}`);
  await c('PUT', '/sensitive/retainage_percentage', { value: '7' });
  await c('POST', '/generate');
  rv = await review();
  check('M8-04', 'Changing retainage clears the acknowledgement', rv.toAcknowledge === 1 && (rv.acknowledgedWarnings?.length ?? 0) === 0, `toAcknowledge=${rv.toAcknowledge} acknowledged=${rv.acknowledgedWarnings?.length}`);
  await c('PUT', '/sensitive/retainage_percentage', { value: '5' });
  await c('POST', '/generate');
  rv = await review();
  check('M8-05', 'Changing it back to 5% does not restore the acknowledgement', rv.toAcknowledge === 1, `toAcknowledge=${rv.toAcknowledge}`);
  await c('POST', '/acknowledgements', { findingId: 'sensitive_deviation:retainage_percentage' });
}

// AC-M3 / AC-M12 / AC-M9
{
  const notReviewed = await c('POST', '/ready', { reviewed: false });
  check('M7-05', 'Ready is refused without the review confirmation', notReviewed.json?.code === 'contracts.review_not_confirmed', show(notReviewed));
  const pre = await c('GET', '/file');
  check('M9-00', 'No file is offered for download before Ready', pre.status === 404, show(pre));
  const ready = await c('POST', '/ready', { reviewed: true });
  const rv = await review();
  check('M3-02', 'The contract reaches Ready', ready.status === 200 && rv.state === 'ready', `${show(ready)} state=${rv.state}`);
  const origins = [...new Set((rv.placements ?? []).map((p) => p.origin))].sort().join(',');
  check('M12-01', 'The summary carries origins, the retainage comparison, the acknowledged warning, the file check and the wording confirmation',
    (rv.placements ?? []).length > 0 && rv.sensitiveTerms?.[0]?.standardValue === '10' && rv.sensitiveTerms?.[0]?.contractValue === '5' && rv.acknowledgedWarnings?.length === 1 && rv.fileCheck?.passed === true && !!rv.legalWording && rv.aiProposed === false,
    `placements=${rv.placements?.length} origins=${origins} retainage=${rv.sensitiveTerms?.[0]?.standardValue}->${rv.sensitiveTerms?.[0]?.contractValue} acknowledged=${rv.acknowledgedWarnings?.length} fileCheck.passed=${rv.fileCheck?.passed} wording=${rv.legalWording ? 'present' : 'missing'} aiProposed=${rv.aiProposed}`);
  const file = await c('GET', '/file');
  check('M3-03', 'The Ready file downloads with the expected name', file.status === 200 && decodeURIComponent(file.headers.get('content-disposition') ?? '').includes('Subcontract NB-2026-047-SC-006 - Bayside Concrete Co.docx'), `${file.status} ${decodeURIComponent(file.headers.get('content-disposition') ?? '')}`);

  const change = await c('PUT', '/values', { values: [typed('scope_name', 'Concrete and Masonry')] });
  const state = (await c('GET', '')).json?.state;
  const old = await c('GET', '/file');
  check('M9-01', 'Changing a value of a Ready contract returns it to Draft', change.status === 200 && state === 'draft', `set=${change.status} state=${state}`);
  check('M9-02', 'The earlier file is not offered as current', old.status === 404, show(old));
  await c('PUT', '/values', { values: [typed('scope_name', 'Concrete')] });
  await c('POST', '/generate');
  const rv2 = await review();
  check('M9-03', 'An acknowledgement the change did not affect stays valid (BR-43a); the file check ran again', rv2.state === 'draft' && rv2.toAcknowledge === 0 && rv2.fileCheck?.passed === true, `state=${rv2.state} toAcknowledge=${rv2.toAcknowledge} fileCheck.passed=${rv2.fileCheck?.passed}`);
  const noConfirm = await c('POST', '/ready', { reviewed: false });
  check('M9-05', 'Ready again needs a new review confirmation', noConfirm.json?.code === 'contracts.review_not_confirmed', show(noConfirm));
  const again = await c('POST', '/ready', { reviewed: true });
  check('M9-04', 'The contract can become Ready again', again.status === 200, show(again));
}

// N2
{
  const unconfirmed = await c('POST', '/send', {});
  check('N2-E2', 'Send without confirmation is refused', unconfirmed.status === 400 && unconfirmed.json?.code === 'request.invalid', show(unconfirmed));
  const [a, b] = await Promise.all([c('POST', '/send', { confirmed: true }), c('POST', '/send', { confirmed: true })]);
  const third = await c('POST', '/send', { confirmed: true });
  const delivery = (await c('GET', '/delivery')).json?.delivery;
  const ids = new Set([a, b, third].map((r) => r.json?.deliveryId));
  const attempts = delivery?.attempts ?? [];
  check('N2-01', 'Two submissions at once and a later one give one delivery with one recorded attempt', a.status === 200 && b.status === 200 && third.status === 200 && ids.size === 1 && attempts.length === 1 && attempts[0].outcome === 'delivered' && !!attempts[0].at, `sends=${a.status},${b.status},${third.status} distinct deliveryIds=${ids.size} attempts=${attempts.length} outcome=${attempts[0]?.outcome} at=${attempts[0]?.at} detail="${attempts[0]?.detail}"`);
  const to = delivery?.message?.to ?? {};
  check('N2-02', 'The recipient is fictional (.example) and marked so; message and attachment are recorded', to.fictional === true && /\.example$/.test(to.email ?? '') && !!delivery?.message?.subject && !!delivery?.message?.attachment?.fileName, `to=${to.email} fictional=${to.fictional} subject="${delivery?.message?.subject}" attachment="${delivery?.message?.attachment?.fileName}"`);
  const state = (await c('GET', '')).json?.state;
  check('N2-03', 'The state reads Simulated sent', /sent/i.test(String(state)), `state=${state}`);
  const locked = await c('PUT', '/values', { values: [typed('scope_name', 'Other')] });
  check('N2-04', 'A sent contract is locked', locked.json?.code === 'contracts.locked', show(locked));
  const lockedTerm = await c('PUT', '/sensitive/retainage_percentage', { value: '10' });
  check('N2-05', 'Retainage of a sent contract is locked too', lockedTerm.status >= 400, show(lockedTerm));
  const file = await c('GET', '/file');
  check('N2-06', 'Download is still available after sending', file.status === 200, `${file.status}`);
}

console.log(failed === 0 ? '\nAll cases passed.' : `\n${failed} case(s) FAILED.`);
process.exit(failed === 0 ? 0 : 1);
