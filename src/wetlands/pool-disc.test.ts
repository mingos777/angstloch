import { describe, expect, it } from 'vitest';
import { poolDisc } from './pool-disc';

describe('poolDisc', () => {
  it.each([
    [1, 1],
    [2, 9],
    [3, 21],
  ])('has the tiles of a disc of radius %i', (radius, tiles) => {
    // given
    const size = radius;

    // when
    const disc = poolDisc(size);

    // then
    expect(disc).toHaveLength(tiles);
  });

  it('measures each tile from the middle', () => {
    // given
    const radius = 2;

    // when
    const corner = poolDisc(radius).find(({ dx, dy }) => dx === 1 && dy === 1);

    // then
    expect(corner?.d).toBeCloseTo(Math.SQRT2);
  });
});
