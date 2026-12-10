// Optional: a much longer value (about 2,400 characters) in the scope description. Checks that the file still reopens.
import { readFileSync, writeFileSync } from 'node:fs';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
const pkg = unzipSync(readFileSync('out/direct-bayside.docx'));
const long = Array.from({ length: 40 }, (_, i) => `Item ${i + 1}: concrete foundations and slab on grade, section ${i + 1}.`).join(' ');
const before = strFromU8(pkg['word/document.xml']);
const after = before.replace('<w:t>Concrete foundations and slab on grade.</w:t>', `<w:t>${long}</w:t>`);
pkg['word/document.xml'] = strToU8(after);
writeFileSync('out/direct-long-value.docx', zipSync(pkg));
console.log(`replaced=${before !== after} valueLength=${long.length}`);
