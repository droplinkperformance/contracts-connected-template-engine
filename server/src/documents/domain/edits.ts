import { readPartText } from './text.ts';
import { partText, type DocxPackage } from './package.ts';

/** Replace `[start, end)` of the unescaped text of node `node` in `part` with `value`. */
export interface TextEdit {
  readonly part: string;
  readonly node: number;
  readonly start: number;
  readonly end: number;
  readonly value: string;
}

export interface Occurrence {
  readonly part: string;
  readonly node: number;
  readonly paragraph: number;
  readonly start: number;
  readonly end: number;
}

export interface LiteralSearch {
  readonly occurrences: readonly Occurrence[];
  /** Paragraphs where the literal exists only across runs: unsupported, reported instead of guessed (ADR 0003). */
  readonly split: ReadonlyArray<{ readonly part: string; readonly paragraph: number }>;
}

const countIn = (hay: string, needle: string): number => (needle ? hay.split(needle).length - 1 : 0);

export function findLiteral(pkg: DocxPackage, literal: string): LiteralSearch {
  const occurrences: Occurrence[] = [];
  const split: Array<{ part: string; paragraph: number }> = [];
  if (!literal) return { occurrences, split };
  for (const part of pkg.textParts) {
    const text = readPartText(partText(pkg, part));
    const inNodes = new Map<number, number>();
    for (const node of text.nodes) {
      let from = 0;
      for (;;) {
        const at = node.text.indexOf(literal, from);
        if (at < 0) break;
        occurrences.push({
          part,
          node: node.index,
          paragraph: node.paragraph,
          start: at,
          end: at + literal.length,
        });
        inNodes.set(node.paragraph, (inNodes.get(node.paragraph) ?? 0) + 1);
        from = at + literal.length;
      }
    }
    text.paragraphs.forEach((p, i) => {
      if (countIn(p.replace(/\t/g, ''), literal) > (inNodes.get(i) ?? 0)) split.push({ part, paragraph: i });
    });
  }
  return { occurrences, split };
}

/** Applies edits to node texts, at text level only. Used by the verifier to compute the expected text. */
export function applyToNodeTexts(texts: readonly string[], edits: readonly TextEdit[]): string[] | null {
  const out = [...texts];
  const byNode = new Map<number, TextEdit[]>();
  for (const e of edits) byNode.set(e.node, [...(byNode.get(e.node) ?? []), e]);
  for (const [node, list] of byNode) {
    let t = out[node];
    if (t === undefined) return null;
    const sorted = [...list].sort((a, b) => b.start - a.start);
    let limit = t.length;
    for (const e of sorted) {
      if (e.start < 0 || e.end > limit || e.start > e.end) return null;
      t = t.slice(0, e.start) + e.value + t.slice(e.end);
      limit = e.start;
    }
    out[node] = t;
  }
  return out;
}
