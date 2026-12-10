#!/usr/bin/env node
// Phase 5 QA: reopen a generated contract with the SuperDoc SDK, a reader independent of our writer and verifier.
// Usage: node docs/qa/phase5/reopen-superdoc.mjs "<file.docx>" <state-dir>
// Read-only on the file (the document is closed with discard). Exit code 1 if a check fails.
import { SuperDocClient } from '../../../server/node_modules/@superdoc/sdk/dist/index.js';

const [file, stateDir] = process.argv.slice(2);
const OLD = ['Palmetto', 'PALMETTO', '1925 Old Tampa Highway', 'Angela Brooks-Whitfield', 'Managing Member', 'SC-005', 'October 30, 2026', 'May 11, 2026', 'June 1, 2026', '412,750', 'Four Hundred Twelve', 'CBC1261544', 'Drywall'];
const NEW = ['Bayside Concrete Co.', '5100 Gandy Blvd, Tampa, FL 33611', 'Luis Ferreira', 'NB-2026-047-SC-006', 'June 22, 2026', 'July 13, 2026', 'November 20, 2026', '$638,000.00', 'Six Hundred Thirty-Eight Thousand and 00/100 Dollars', 'CGC1533310', 'five percent (5%)', 'Concrete foundations and slab on grade.'];

const client = new SuperDocClient({ stateDir });
let failed = 0;
try {
  await client.connect();
  const doc = await client.open({ doc: file });
  const text = await doc.getText();
  const props = await doc.documentProperties.get();
  await doc.close({ discard: true });
  console.log(`opened: yes  body characters: ${text.length}  title: ${props.title}`);
  const oldFound = OLD.filter((v) => text.includes(v));
  const newMissing = NEW.filter((v) => !text.includes(v));
  console.log(`old values found: ${oldFound.length ? oldFound.join(' | ') : 'none'} (${OLD.length} searched)`);
  console.log(`new values missing: ${newMissing.length ? newMissing.join(' | ') : 'none'} (${NEW.length} searched)`);
  if (oldFound.length || newMissing.length || props.title !== 'Subcontract NB-2026-047-SC-006') failed = 1;
} finally {
  await client.dispose();
}
console.log(failed ? 'FAIL' : 'PASS');
process.exit(failed);
