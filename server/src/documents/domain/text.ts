import { unescapeXml } from './xml.ts';

/** One `<w:t>` node: its unescaped text and where its raw content sits in the part's XML. */
export interface TextNode {
  readonly index: number;
  readonly paragraph: number;
  readonly text: string;
  readonly contentStart: number;
  readonly contentEnd: number;
}

export interface PartText {
  readonly nodes: readonly TextNode[];
  /** Visible text per paragraph, joined across runs (tabs as \t). */
  readonly paragraphs: readonly string[];
}

const PARAGRAPH = /<w:p[ >][\s\S]*?<\/w:p>/g;
const NODE = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
const TEXT_OR_TAB = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>/g;

export function readPartText(xml: string): PartText {
  const ranges: Array<readonly [number, number]> = [];
  const paragraphs: string[] = [];
  for (const m of xml.matchAll(PARAGRAPH)) {
    ranges.push([m.index, m.index + m[0].length]);
    paragraphs.push(
      [...m[0].matchAll(TEXT_OR_TAB)].map((t) => (t[1] === undefined ? '\t' : unescapeXml(t[1]))).join(''),
    );
  }
  const nodes: TextNode[] = [];
  let p = 0;
  for (const m of xml.matchAll(NODE)) {
    while (p < ranges.length && ranges[p]![1] <= m.index) p += 1;
    const contentStart = m.index + m[0].length - '</w:t>'.length - m[1]!.length;
    nodes.push({
      index: nodes.length,
      paragraph: p,
      text: unescapeXml(m[1]!),
      contentStart,
      contentEnd: contentStart + m[1]!.length,
    });
  }
  return { nodes, paragraphs };
}

/** The part's markup with every text node emptied: equal skeletons mean equal structure and formatting. */
export const skeleton = (xml: string): string =>
  xml.replace(
    NODE,
    (all, content: string) => all.slice(0, all.length - '</w:t>'.length - content.length) + '</w:t>',
  );
