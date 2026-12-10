// Public surface of the standards context (ADR 0002).
export type { Standard, TermDecision, Classification, ApprovalRecord } from './domain/standard.ts';
export type { Detection, DetectedTerm, DetectedOccurrence } from './domain/detection.ts';
export { CATALOG, fieldByCode, type CatalogField, type FieldType } from './domain/catalog.ts';
export type { StandardRepository } from './application/ports.ts';
