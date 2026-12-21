import { describe, expect, it } from 'vitest';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { mulberry32 } from '../test-helpers/mulberry32';
import { buildWetland } from './build-wetland';
import type { WetlandBands } from './wetland-bands';

const base = emptyMap({ width: 40, height: 1, tile: Tile.Grass });

const BANDS: WetlandBands = {
  deepLevel: -0.5,
  reedLevel: -0.5,
  waterLevel: 0,
  mudLevel: 0.5,
  reedDensity: 0,
  standingTrees: 0.5,
  deadTrees: 0.3,
  treeTile: Tile.Tree,
  deepTile: Tile.DeepWater,
  shallowTile: Tile.ShallowWater,
  reedTile: Tile.Reeds,
  mudTile: Tile.Mud,
  deadTreeTile: Tile.DeadTree,
};

/** A wetness that rises from -1 at the left edge to 1 at the right edge. */
const ramp = (x: number): number => -1 + (2 * (x + 0.5)) / 40;

describe('buildWetland', () => {
  it('cuts the wetness into the bands', () => {
    // given
    const state = base();

    // when
    buildWetland(state, BANDS, mulberry32(1), {
      wetness: ramp,
      deepen: false,
    });

    // then
    expect(state.grid.toString()).toBe(
      '≈'.repeat(10) + '~'.repeat(10) + ','.repeat(10) + '"'.repeat(10),
    );
  });

  it('lays mud on the dry ground where dryMud says so', () => {
    // given
    const state = base();

    // when
    buildWetland(state, BANDS, mulberry32(1), {
      wetness: () => 1,
      deepen: false,
      dryMud: (x) => x < 5,
    });

    // then
    expect(state.grid.toString()).toBe(','.repeat(5) + '"'.repeat(35));
  });

  it('deepens the shallow water that is there with deepen', () => {
    // given
    const state = base();
    state.grid.set(0, 0, Tile.ShallowWater);

    // when
    buildWetland(state, BANDS, mulberry32(1), {
      wetness: () => -0.9,
      deepen: true,
    });

    // then
    expect(state.grid.get(0, 0)).toBe(Tile.DeepWater);
  });

  it('leaves the shallow water that is there without deepen', () => {
    // given
    const state = base();
    state.grid.set(0, 0, Tile.ShallowWater);

    // when
    buildWetland(state, BANDS, mulberry32(1), {
      wetness: () => -0.9,
      deepen: false,
    });

    // then
    expect(state.grid.get(0, 0)).toBe(Tile.ShallowWater);
    expect(state.grid.get(1, 0)).toBe(Tile.DeepWater);
  });
});
