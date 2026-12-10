import { describe, expect, it } from 'vitest';
import { toVisualTargets } from '../src/components/highlight-targets';

const point = (blockId: string, offset: number) => ({ kind: 'text', blockId, offset });

describe('toVisualTargets', () => {
  it('should turn a match inside one block into a text range target', () => {
    const target = { kind: 'selection', start: point('00000003', 257), end: point('00000003', 277) };
    expect(toVisualTargets([target])).toEqual([
      { kind: 'text', blockId: '00000003', range: { start: 257, end: 277 } },
    ]);
  });

  it('should skip a match that spans two blocks, an empty range and a missing target', () => {
    expect(
      toVisualTargets([
        { kind: 'selection', start: point('a', 3), end: point('b', 2) },
        { kind: 'selection', start: point('a', 5), end: point('a', 5) },
        undefined,
      ]),
    ).toEqual([]);
  });
});
