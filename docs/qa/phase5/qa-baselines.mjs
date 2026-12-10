#!/usr/bin/env node
// Phase 5 QA, AC-M10: the same journey with each sample as the baseline and a second, different deal.
// Usage: node docs/qa/phase5/qa-baselines.mjs [base-url] [samples-dir]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { unzipSync, strFromU8 } from '../../../server/node_modules/fflate/esm/index.mjs';

const BASE = process.argv[2] ?? 'http://127.0.0.1:3100';
const SAMPLES = process.argv[3] ?? 'challenge/docs';
const FILES = {
  gulfstream: 'subcontract-gulfstream-mechanical.docx',
  palmetto: 'subcontract-palmetto-drywall.docx',
  summit: 'subcontract-summit-ridge-electric.docx',
};
// Distinctive deal values of each baseline that must not survive (names, numbers, signers).
const OLD = {
  gulfstream: ['Gulfstream', 'GULFSTREAM', 'Thomas J. Oyelaran', 'SC-022'],
  palmetto: ['Palmetto', 'PALMETTO', 'Angela Brooks-Whitfield', 'SC-005'],
  summit: ['Summit Ridge', 'SUMMIT RIDGE', 'Maria L. Santos', 'SC-014'],
};
const DEAL = {
  selling_company_name: 'Harbor Glass & Glazing, Inc.',
  selling_company_issuing_office_address: '300 Channelside Dr, Tampa, FL 33602',
  selling_company_license_number: 'CGC1599001',
  selling_company_default_signer_name: 'Dana Whitlock',
  selling_company_default_signer_title: 'President',
  project_name: 'Bayshore Library Renovation',
  project_number: 'NB-2026-088',
  project_location_address: '1 Bayshore Way, St. Petersburg, FL 33701',
  project_owner_name: 'City of St. Petersburg',
  scope_contract_number: 'NB-2026-088-SC-001',
  scope_name: 'Glazing',
  scope_description: 'Storefront and curtain wall glazing for the reading room.',
  scope_amount: '245500.50',
  project_estimated_start_date: '2026-09-01',
  project_estimated_end_date: '2027-02-15',
  effective_date: '2026-08-20',
};
const EXPECT = ['Harbor Glass & Glazing, Inc.', 'HARBOR GLASS & GLAZING, INC.', 'Dana Whitlock', 'NB-2026-088-SC-001', 'September 1, 2026', 'February 15, 2027', 'August 20, 2026', '$245,500.50', 'Two Hundred Forty-Five Thousand Five Hundred and 50/100 Dollars', 'ten percent (10%)', 'Glazing Work'];

const api = async (method, path, body) => {
  const res = await fetch(BASE + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const bytes = new Uint8Array(await res.arrayBuffer());
  let json = null;
  if ((res.headers.get('content-type') ?? '').includes('json')) json = JSON.parse(new TextDecoder().decode(bytes));
  return { status: res.status, json, bytes, headers: res.headers };
};

let failed = 0;
for (const baseline of Object.keys(FILES)) {
  const form = new FormData();
  for (const name of Object.values(FILES)) form.append('files', new Blob([readFileSync(join(SAMPLES, name))]), name);
  const files = (await (await fetch(BASE + '/api/files', { method: 'POST', body: form })).json()).files;
  const sid = (await api('POST', '/api/standards', { fileIds: files.map((f) => f.fileId), baselineFileId: files.find((f) => f.fileName === FILES[baseline]).fileId })).json.standardId;
  await api('POST', `/api/standards/${sid}/decisions`, { termId: 'retainage_percentage', classification: 'sensitive', field: 'retainage_percentage' });
  await api('PUT', `/api/standards/${sid}/standard-values/retainage_percentage`, { value: '10' });
  await api('POST', `/api/standards/${sid}/decisions`, { termId: 'selling_company_notice_recipient', classification: 'blank', field: 'selling_company_notice_recipient' });
  await api('POST', `/api/standards/${sid}/clear-matches`, {});
  const approved = await api('POST', `/api/standards/${sid}/approval`, { wordingConfirmed: true });
  const cid = (await api('POST', '/api/contracts', { standardId: sid })).json.contractId;
  const values = [...Object.entries(DEAL).map(([field, value]) => ({ field, value, origin: 'typed' })), { field: 'selling_company_notice_recipient', value: '', origin: 'same_as_signer' }];
  const set = await api('PUT', `/api/contracts/${cid}/values`, { values });
  await api('PUT', `/api/contracts/${cid}/sensitive/retainage_percentage`, { value: '10' });
  await api('POST', `/api/contracts/${cid}/generate`);
  const review = (await api('GET', `/api/contracts/${cid}/review`)).json;
  const ready = await api('POST', `/api/contracts/${cid}/ready`, { reviewed: true });
  const file = await api('GET', `/api/contracts/${cid}/file`);
  let oldFound = ['(no file)'];
  let missing = ['(no file)'];
  if (file.status === 200) {
    const text = Object.entries(unzipSync(file.bytes)).filter(([n]) => n.endsWith('.xml')).map(([, d]) => strFromU8(d).replace(/<[^>]*>/g, '').replaceAll('&amp;', '&')).join('\n');
    oldFound = OLD[baseline].filter((v) => text.includes(v));
    missing = EXPECT.filter((v) => !text.includes(v));
  }
  const levels = review.fileCheck?.levels ?? {};
  const pass = approved.status === 200 && set.status === 200 && review.mustFix === 0 && review.toAcknowledge === 0 && review.fileCheck?.passed === true && Object.values(levels).every(Boolean) && ready.status === 200 && file.status === 200 && oldFound.length === 0 && missing.length === 0;
  if (!pass) failed += 1;
  console.log(`M10-${baseline} | baseline ${FILES[baseline]}, second deal | approve=${approved.status} set=${set.status} mustFix=${review.mustFix} toAcknowledge=${review.toAcknowledge} fileCheck=${JSON.stringify(levels)} ready=${ready.status} file=${file.status} name="${decodeURIComponent(file.headers.get('content-disposition') ?? '').split("''")[1] ?? ''}" old values found=[${oldFound.join(', ')}] new values missing=[${missing.join(', ')}] | ${pass ? 'PASS' : 'FAIL'}`);
}
process.exit(failed ? 1 : 0);
