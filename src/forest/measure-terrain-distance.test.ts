import { describe, expect, it } from 'vitest';
import { measureTerrainDistance } from './measure-terrain-distance';

describe('measureTerrainDistance', () => {
  it('counts the tiles to the nearest marked one, diagonals as 1', () => {
    // given
    const terrain = new Uint8Array(20);
    terrain[1 * 5 + 1] = 1;

    // when
    const distances = measureTerrainDistance(terrain, 5, 4);

    // then
    expect([...distances]).toEqual(
      [
        [1, 1, 1, 2, 3],
        [1, 0, 1, 2, 3],
        [1, 1, 1, 2, 3],
        [2, 2, 2, 2, 3],
      ].flat(),
    );
  });

  it('is infinite without a marked tile', () => {
    // given
    const terrain = new Uint8Array(4);

    // when
    const distances = measureTerrainDistance(terrain, 2, 2);

    // then
    expect([...distances]).toEqual([Infinity, Infinity, Infinity, Infinity]);
  });
});
