// Synthetic "unclean" variant of the Palmetto file: the subcontract number is split across two runs
// in the body and in the header (what Word does after an edit or a spell-check pass). Written to out/.
import { readFileSync, writeFileSync } from 'node:fs';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
const pkg = unzipSync(readFileSync('../../challenge/docs/subcontract-palmetto-drywall.docx'));
let n = 0;
const split = (xml) => xml.replace(/<w:r>((?:<w:rPr>(?:(?!<\/w:rPr>).)*<\/w:rPr>)?)((?:<w:tab\/>)*)<w:t>([^<]*?)NB-2026-047-SC-005<\/w:t><\/w:r>/g, (_, rpr, tabs, pre) => { n++;
  return `<w:r>${rpr}${tabs}<w:t xml:space="preserve">${pre}NB-2026-047-</w:t></w:r><w:r>${rpr}<w:t>SC-005</w:t></w:r>`; });
for (const part of ['word/document.xml', 'word/header1.xml']) pkg[part] = strToU8(split(strFromU8(pkg[part])));
writeFileSync('out/fixture-split-runs.docx', zipSync(pkg));
console.log(`split occurrences: ${n}`);
