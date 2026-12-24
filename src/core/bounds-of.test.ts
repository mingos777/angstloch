import { describe, expect, it } from 'vitest';
import { boundsOf } from './bounds-of';

describe('boundsOf', () => {
  it('returns the smallest rectangle that holds the points', () => {
    // given
    const points = [
      { x: 4, y: 7 },
      { x: 2, y: 9 },
      { x: 5, y: 8 },
    ];

    // when
    const bounds = boundsOf(points);

    // then
    expect(bounds).toEqual({ x: 2, y: 7, width: 4, height: 3 });
  });

  it('takes more points than a call can take arguments', () => {
    // given
    const points = Array.from({ length: 300_000 }, (_, i) => ({ x: i, y: 0 }));

    // when
    const bounds = boundsOf(points);

    // then
    expect(bounds).toEqual({ x: 0, y: 0, width: 300_000, height: 1 });
  });
});
