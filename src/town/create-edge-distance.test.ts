import { describe, expect, it } from 'vitest';
import { createEdgeDistance } from './create-edge-distance';

describe('createEdgeDistance', () => {
  it('measures from the nearest edge of the map, in the coordinates of the area', () => {
    // given
    const box = { x: 2, y: 3, width: 4, height: 4 };

    // when
    const distance = createEdgeDistance(box, 10, 8);

    // then
    expect(distance(0, 0)).toBe(2);
    expect(distance(3, 3)).toBe(1);
    expect(distance(7, 0)).toBe(0);
  });

  it('is negative outside the map', () => {
    // given
    const box = { x: 0, y: 0, width: 10, height: 8 };

    // when
    const distance = createEdgeDistance(box, 10, 8);

    // then
    expect(distance(-1, 4)).toBe(-1);
    expect(distance(4, 8)).toBe(-1);
  });
});
