import { strToU8 } from 'fflate';
import { appError, err, ok, type Result } from '../../shared/result.ts';
import { applyToNodeTexts, type TextEdit } from './edits.ts';
import { partText, writePackage, type DocxPackage } from './package.ts';
import { readPartText } from './text.ts';
import { escapeXmlText, isWritableXmlText } from './xml.ts';

/**
 * Direct edit (ADR 0003): only the text of the given nodes and `dc:title` change; every other byte of
 * every part stays as it is. `title` null leaves the title untouched.
 */
export function writeDocument(
  pkg: DocxPackage,
  edits: readonly TextEdit[],
  title: string | null,
): Result<Uint8Array> {
  if (edits.some((e) => !isWritableXmlText(e.value)) || (title !== null && !isWritableXmlText(title)))
    return err(appError('document.invalid_text', 'A value has a character that a Word file cannot hold.'));
  const entries = new Map(pkg.entries);
  const byPart = new Map<string, TextEdit[]>();
  for (const e of edits) byPart.set(e.part, [...(byPart.get(e.part) ?? []), e]);

  for (const [part, list] of byPart) {
    if (!pkg.textParts.includes(part))
      return err(appError('document.edit_out_of_range', 'An edit targets an unknown part.'));
    const xml = partText(pkg, part);
    const { nodes } = readPartText(xml);
    const updated = applyToNodeTexts(
      nodes.map((n) => n.text),
      list,
    );
    if (!updated)
      return err(appError('document.edit_out_of_range', 'An edit does not match the document text.'));
    const touched = [...new Set(list.map((e) => e.node))].sort((a, b) => b - a);
    let out = xml;
    for (const index of touched) {
      const node = nodes[index]!;
      out = out.slice(0, node.contentStart) + escapeXmlText(updated[index]!) + out.slice(node.contentEnd);
    }
    entries.set(part, strToU8(out));
  }

  if (title !== null) {
    const core = partText(pkg, 'docProps/core.xml');
    if (core.includes('<dc:title>')) {
      entries.set(
        'docProps/core.xml',
        strToU8(
          core.replace(/<dc:title>[\s\S]*?<\/dc:title>/, `<dc:title>${escapeXmlText(title)}</dc:title>`),
        ),
      );
    }
  }
  return ok(writePackage(pkg.names, entries));
}
