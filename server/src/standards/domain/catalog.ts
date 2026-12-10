// The product catalog (challenge/catalog.json) plus the four fields added by BR-15. Only the product extends it.
export type FieldType = 'text' | 'address' | 'date' | 'currency' | 'long_text' | 'percent';

export interface CatalogField {
  readonly code: string;
  readonly label: string;
  readonly type: FieldType;
}

export const CATALOG: readonly CatalogField[] = [
  { code: 'buying_company_name', label: 'General Contractor Name', type: 'text' },
  {
    code: 'buying_company_issuing_office_address',
    label: 'General Contractor Office Address',
    type: 'address',
  },
  { code: 'buying_company_default_signer_name', label: 'General Contractor Signer Name', type: 'text' },
  { code: 'buying_company_default_signer_title', label: 'General Contractor Signer Title', type: 'text' },
  { code: 'buying_company_license', label: 'General Contractor License', type: 'text' },
  { code: 'selling_company_name', label: 'Subcontractor Name', type: 'text' },
  { code: 'selling_company_dba', label: 'Subcontractor DBA', type: 'text' },
  { code: 'selling_company_issuing_office_address', label: 'Subcontractor Address', type: 'address' },
  { code: 'selling_company_license_number', label: 'Subcontractor License Number', type: 'text' },
  { code: 'selling_company_tin', label: 'Subcontractor Tax ID', type: 'text' },
  { code: 'selling_company_default_signer_name', label: 'Subcontractor Signer Name', type: 'text' },
  { code: 'selling_company_default_signer_title', label: 'Subcontractor Signer Title', type: 'text' },
  { code: 'project_name', label: 'Project Name', type: 'text' },
  { code: 'project_number', label: 'Project Number', type: 'text' },
  { code: 'project_location_address', label: 'Project Location', type: 'address' },
  { code: 'project_owner_name', label: 'Project Owner', type: 'text' },
  { code: 'project_estimated_start_date', label: 'Start Date', type: 'date' },
  { code: 'project_estimated_end_date', label: 'Completion Date', type: 'date' },
  { code: 'scope_name', label: 'Scope Name', type: 'text' },
  { code: 'scope_description', label: 'Scope Description', type: 'long_text' },
  { code: 'scope_contract_number', label: 'Subcontract Number', type: 'text' },
  { code: 'scope_amount', label: 'Contract Sum', type: 'currency' },
  { code: 'scope_amount_in_words', label: 'Contract Sum in Words', type: 'text' },
  { code: 'scope_due_date', label: 'Scope Due Date', type: 'date' },
  // Added by BR-15:
  { code: 'effective_date', label: 'Effective Date', type: 'date' },
  { code: 'retainage_percentage', label: 'Retainage', type: 'percent' },
  { code: 'selling_company_notice_recipient', label: 'Subcontractor Notice Recipient', type: 'text' },
  { code: 'buying_company_notice_recipient', label: 'General Contractor Notice Recipient', type: 'text' },
];

export const fieldByCode = (code: string): CatalogField | undefined => CATALOG.find((f) => f.code === code);
