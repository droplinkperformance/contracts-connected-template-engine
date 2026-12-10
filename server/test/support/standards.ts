import { readPackage } from '../../src/documents/index.ts';
import { detect, type SourceFile } from '../../src/standards/domain/detection.ts';
import {
  approveClearMatches,
  approveStandard,
  classifyTerm,
  setStandardValue,
} from '../../src/standards/domain/approval.ts';
import type { Standard } from '../../src/standards/domain/standard.ts';
import type { Result } from '../../src/shared/result.ts';
import { readSample, SAMPLE_NAMES } from '../fixtures/samples.ts';

export type Key = keyof typeof SAMPLE_NAMES;
export const unwrap = <T>(r: Result<T>): T => {
  if (!r.ok) throw new Error(r.error.code);
  return r.value;
};
export const errorCode = <T>(r: Result<T>) => (r.ok ? null : r.error.code);

export function source(key: Key): SourceFile {
  return { fileId: `file-${key}`, fileName: SAMPLE_NAMES[key], pkg: unwrap(readPackage(readSample(key))) };
}

/** A standard approved the way Renee does it in the journey: retainage 10%, notice recipient a blank. */
export function approvedStandard(baseline: Key = 'palmetto'): Standard {
  const keys: Key[] = ['gulfstream', 'palmetto', 'summit'];
  const others = keys.filter((k) => k !== baseline).map(source);
  const base = source(baseline);
  let s: Standard = {
    id: `std-${baseline}`,
    status: 'draft',
    createdAt: '2026-12-10T14:00:00.000Z',
    files: [base, ...others].map((f) => ({ fileId: f.fileId, fileName: f.fileName })),
    baselineFileId: base.fileId,
    detection: unwrap(detect(base, others)),
    decisions: [],
    approval: null,
  };
  s = unwrap(classifyTerm(s, 'retainage_percentage', 'sensitive', 'retainage_percentage'));
  s = unwrap(setStandardValue(s, 'retainage_percentage', '10'));
  s = unwrap(
    classifyTerm(s, 'selling_company_notice_recipient', 'blank', 'selling_company_notice_recipient'),
  );
  s = unwrap(approveClearMatches(s));
  return unwrap(approveStandard(s, { wordingConfirmed: true, at: new Date('2026-12-10T14:05:00Z') }));
}

/** The Bayside deal: BRIEF.md:26 plus A2 to A8. Project details reused from Palmetto (A2). */
export const BAYSIDE = {
  typed: {
    selling_company_name: 'Bayside Concrete Co.',
    selling_company_issuing_office_address: '5100 Gandy Blvd, Tampa, FL 33611',
    selling_company_license_number: 'CGC1533310',
    selling_company_default_signer_name: 'Luis Ferreira',
    selling_company_default_signer_title: 'Owner',
    project_name: 'Lakewood Elementary School Addition',
    scope_contract_number: 'NB-2026-047-SC-006',
    scope_name: 'Concrete',
    scope_description: 'Concrete foundations and slab on grade.',
    scope_amount: '638000.00',
    project_estimated_start_date: '2026-07-13',
    project_estimated_end_date: '2026-11-20',
    effective_date: '2026-06-22',
  },
  reused: {
    project_number: 'NB-2026-047',
    project_location_address: '8800 Lakewood Ranch Road, Sarasota, FL 34240',
    project_owner_name: 'Coastal County School Board',
  },
  retainage: '5',
} as const;

/** A second, different deal (AC-M10): new project, retainage at the standard value. */
export const SECOND_DEAL = {
  typed: {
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
  },
  reused: {},
  retainage: '10',
} as const;
