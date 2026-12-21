import { describe, expect, it } from 'vitest';
import { Tile } from '../core/tile';
import { assertWetlandBands } from './assert-wetland-bands';
import type { WetlandBands } from './wetland-bands';

const BANDS: WetlandBands = {
  deepLevel: -0.55,
  reedLevel: -0.35,
  waterLevel: -0.15,
  mudLevel: 0.15,
  reedDensity: 0.2,
  standingTrees: 0.5,
  deadTrees: 0.3,
  treeTile: Tile.Tree,
  deepTile: Tile.DeepWater,
  shallowTile: Tile.ShallowWater,
  reedTile: Tile.Reeds,
  mudTile: Tile.Mud,
  deadTreeTile: Tile.DeadTree,
};

describe('assertWetlandBands', () => {
  it('accepts bands that rise from deep to mud', () => {
    // given
    const check = () => {
      assertWetlandBands(BANDS);
    };

    // when / then
    expect(check).not.toThrow();
  });

  it.each([
    ['a level out of range', { deepLevel: -1.5 }],
    ['levels out of order', { waterLevel: 0.2 }],
    ['a chance out of range', { reedDensity: 1.5 }],
    ['a bad tile', { mudTile: 99 as Tile }],
  ])('throws a RangeError for %s', (_, bad) => {
    // given
    const check = () => {
      assertWetlandBands({ ...BANDS, ...bad });
    };

    // when / then
    expect(check).toThrow(RangeError);
  });
});
