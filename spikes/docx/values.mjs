// Palmetto (baseline) -> Bayside (new deal). Order matters: longest first, so that
// NB-2026-047-SC-005 is handled as a whole value and NB-2026-047 (authorised reuse) is left alone.
// SPIKE_BASELINE / SPIKE_TAG let the same scripts run on a synthetic variant (split runs, long value).
export const BASELINE = process.env.SPIKE_BASELINE ?? '../../challenge/docs/subcontract-palmetto-drywall.docx';
export const TAG = process.env.SPIKE_TAG ?? '';
export const SAMPLES = [
  '../../challenge/docs/subcontract-gulfstream-mechanical.docx',
  '../../challenge/docs/subcontract-palmetto-drywall.docx',
  '../../challenge/docs/subcontract-summit-ridge-electric.docx',
];
export const MAP = [
  ['Cold-formed metal stud framing, gypsum board partitions and ceilings, acoustical insulation, taping and finishing to Level 4, and fire-rated assemblies for the new two-story classroom wing, as shown on drawings A-201 through A-240.', 'Concrete foundations and slab on grade.'],
  ['Four Hundred Twelve Thousand Seven Hundred Fifty and 00/100 Dollars', 'Six Hundred Thirty-Eight Thousand and 00/100 Dollars'],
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
  ['05/11/2026', ''], // BR-21: signature dates are never filled
];
// Values of the baseline that must stay exactly as they are (C6).
export const MUST_STAY = [
  'Northgate Builders, Inc.', 'NORTHGATE BUILDERS, INC.', '1450 Harbor Point Drive, Suite 300, Tampa, FL 33602',
  'Daniel R. Whitaker', 'Vice President of Operations', 'Lakewood Elementary School Addition',
  '8800 Lakewood Ranch Road, Sarasota, FL 34240', 'Coastal County School Board', 'five percent (5%)',
];
export const PROJECT_NUMBER = 'NB-2026-047'; // authorised reuse; must not be touched by the SC-005 replacement
export const ESCAPE_VALUE = `Bayside Concrete & Sons <Co.> "Q" 'A'`;
