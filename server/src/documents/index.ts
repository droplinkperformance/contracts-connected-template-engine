// Public surface of the documents context (ADR 0002): reading, writing and verifying Word packages.
export { readPackage, partText, PACKAGE_LIMITS, type DocxPackage } from './domain/package.ts';
export { readPartText, type PartText, type TextNode } from './domain/text.ts';
export { findLiteral, type TextEdit, type Occurrence, type LiteralSearch } from './domain/edits.ts';
export { writeDocument } from './domain/writer.ts';
export { isWritableXmlText } from './domain/xml.ts';
export { verifyGenerated, type VerifyInput, type IntegrityReport } from './domain/verifier.ts';
export { contentFingerprint, sha256 } from './domain/fingerprint.ts';
