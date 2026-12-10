// Converts SuperDoc `doc.query.match` selection targets into the text targets that
// `superdoc.ui.decorations.highlight(...).replace()` paints (docs.superdoc.dev/editor/custom-ui/review-highlights).
// Only targets inside one block can be painted as one text range; others are skipped.
export interface TextPoint {
  readonly kind?: string;
  readonly blockId?: string;
  readonly offset?: number;
}
export interface SelectionTarget {
  readonly kind?: string;
  readonly start?: TextPoint;
  readonly end?: TextPoint;
}
export interface VisualTextTarget {
  readonly kind: 'text';
  readonly blockId: string;
  readonly range: { readonly start: number; readonly end: number };
}

export function toVisualTargets(targets: ReadonlyArray<SelectionTarget | undefined>): VisualTextTarget[] {
  const out: VisualTextTarget[] = [];
  for (const t of targets) {
    const s = t?.start;
    const e = t?.end;
    if (!s?.blockId || s.blockId !== e?.blockId) continue;
    if (typeof s.offset !== 'number' || typeof e.offset !== 'number' || e.offset <= s.offset) continue;
    out.push({ kind: 'text', blockId: s.blockId, range: { start: s.offset, end: e.offset } });
  }
  return out;
}
