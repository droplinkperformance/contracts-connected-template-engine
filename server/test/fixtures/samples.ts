import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const docs = fileURLToPath(new URL('../../../challenge/docs/', import.meta.url));

export const SAMPLE_NAMES = {
  gulfstream: 'subcontract-gulfstream-mechanical.docx',
  palmetto: 'subcontract-palmetto-drywall.docx',
  summit: 'subcontract-summit-ridge-electric.docx',
} as const;

export const readSample = (key: keyof typeof SAMPLE_NAMES): Uint8Array =>
  readFileSync(docs + SAMPLE_NAMES[key]);

/** Palmetto (baseline) -> Bayside, from BRIEF.md:26 and discovery A2-A8. Signature dates are emptied (BR-21). */
export const PALMETTO_TO_BAYSIDE: ReadonlyArray<readonly [string, string]> = [
  [
    'Cold-formed metal stud framing, gypsum board partitions and ceilings, acoustical insulation, taping and finishing to Level 4, and fire-rated assemblies for the new two-story classroom wing, as shown on drawings A-201 through A-240.',
    'Concrete foundations and slab on grade.',
  ],
  [
    'Four Hundred Twelve Thousand Seven Hundred Fifty and 00/100 Dollars',
    'Six Hundred Thirty-Eight Thousand and 00/100 Dollars',
  ],
  ['1925 Old Tampa Highway, Lakeland, FL 33815', '5100 Gandy Blvd, Tampa, FL 33611'],
  ['Palmetto Drywall & Framing Co.', 'Bayside Concrete Co.'],
  ['PALMETTO DRYWALL & FRAMING CO.', 'BAYSIDE CONCRETE CO.'],
  ['Metal Framing and Drywall Work', 'Concrete Work'],
  ['Angela Brooks-Whitfield', 'Luis Ferreira'],
  ['NB-2026-047-SC-005', 'NB-2026-047-SC-006'],
  ['October 30, 2026', 'November 20, 2026'],
  ['Managing Member', 'Owner'],
  ['May 11, 2026', 'June 22, 2026'],
  ['June 1, 2026', 'July 13, 2026'],
  ['$412,750.00', '$638,000.00'],
  ['CBC1261544', 'CGC1533310'],
  ['05/11/2026', ''],
];
