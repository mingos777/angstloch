import { describe, expect, it } from 'vitest';
import type { Grid } from '../core/grid';
import { Tile } from '../core/tile';
import type { NoiseFunction } from '../noise/noise-function';
import { plantTrees } from '../forest/plant-trees';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import { mulberry32 } from '../test-helpers/mulberry32';
import { floodSwamp } from './flood-swamp';

const base = emptyMap({ width: 40, height: 1, tile: Tile.Grass });

/** Noise that rises from -1 at the left edge to 1 at the right edge of a 40-wide map. */
const ramp: NoiseFunction = (x) => -1 + (2 * x) / 40;

/** A noise level everywhere. */
function flat(level: number): NoiseFunction {
  return () => level;
}

function count(grid: Grid, tile: Tile): number {
  let total = 0;
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      total += grid.get(x, y) === tile ? 1 : 0;
    }
  }
  return total;
}

/** Fills the first row with trees, marked prunable as `plantTrees` marks them. */
function plantRow(state: ReturnType<typeof base>): void {
  for (let x = 0; x < state.grid.width; ++x) {
    state.grid.set(x, 0, Tile.Tree);
    state.prunable[x] = 1;
  }
}

const NOISE_UNITS = { scaleX: 1, scaleY: 1 };

describe('floodSwamp', () => {
  it('lays the bands from wet to dry along the noise', () => {
    // given
    const step = floodSwamp({
      ...NOISE_UNITS,
      noise: ramp,
      deepLevel: -0.5,
      reedLevel: -0.5,
      waterLevel: 0,
      mudLevel: 0.5,
      mudPatches: { level: -1 },
      reedDensity: 0,
    });

    // when
    const { grid } = pipeline(base, [step], { random: mulberry32(1) });

    // then
    expect(grid.toString()).toBe(
      '≈'.repeat(10) + '~'.repeat(10) + ','.repeat(10) + '"'.repeat(10),
    );
  });

  it('grows reeds only on the fringe below the waterline', () => {
    // given
    const step = floodSwamp({
      ...NOISE_UNITS,
      noise: ramp,
      deepLevel: -1,
      reedLevel: -0.5,
      waterLevel: 0,
      mudLevel: 0,
      mudPatches: { level: -1 },
      reedDensity: 1,
    });

    // when
    const { grid } = pipeline(base, [step], { random: mulberry32(1) });

    // then
    expect(grid.toString()).toBe(
      '~'.repeat(10) + '|'.repeat(10) + '"'.repeat(20),
    );
  });

  it('leaves the trees on the mud', () => {
    // given
    const state = base();
    plantRow(state);

    // when
    floodSwamp({ noise: flat(-0.1), waterLevel: -0.2, mudLevel: 0 })(state, {
      random: mulberry32(1),
    });

    // then
    expect(count(state.grid, Tile.Tree)).toBe(40);
  });

  it('drowns every tree in deep water', () => {
    // given
    const state = base();
    plantRow(state);

    // when
    floodSwamp({ noise: flat(-0.9), standingTrees: 1 })(state, {
      random: mulberry32(1),
    });

    // then
    expect(count(state.grid, Tile.DeepWater)).toBe(40);
  });

  it("floods a tile of the game's own planted as ground cover", () => {
    // given
    const state = pipeline(
      base,
      [plantTrees({ tile: 130, density: { min: 1, max: 1 } })],
      { random: mulberry32(1) },
    );

    // when
    floodSwamp({ noise: flat(-0.9) })(state, { random: mulberry32(1) });

    // then
    expect(count(state.grid, Tile.DeepWater)).toBe(40);
  });

  it('keeps every tree standing in shallow water with a chance of 1', () => {
    // given
    const state = base();
    plantRow(state);

    // when
    floodSwamp({ noise: flat(-0.3), standingTrees: 1, deadTrees: 0 })(state, {
      random: mulberry32(1),
    });

    // then
    expect(count(state.grid, Tile.Tree)).toBe(40);
  });

  it('drowns every tree in shallow water with a chance of 0', () => {
    // given
    const state = base();
    plantRow(state);

    // when
    floodSwamp({ noise: flat(-0.3), standingTrees: 0, reedDensity: 0 })(state, {
      random: mulberry32(1),
    });

    // then
    expect(count(state.grid, Tile.ShallowWater)).toBe(40);
  });

  it('kills the standing trees with the dead share', () => {
    // given
    const state = base();
    plantRow(state);

    // when
    floodSwamp({ noise: flat(-0.3), standingTrees: 1, deadTrees: 1 })(state, {
      random: mulberry32(1),
    });

    // then
    expect(count(state.grid, Tile.DeadTree)).toBe(40);
  });

  it('kills about the dead share of the standing trees', () => {
    // given
    const state = emptyMap({ width: 50, height: 20, tile: Tile.Grass })();
    for (let at = 0; at < 1000; ++at) {
      state.grid.set(at % 50, Math.floor(at / 50), Tile.Tree);
      state.prunable[at] = 1;
    }

    // when
    floodSwamp({ noise: flat(-0.3), standingTrees: 1, deadTrees: 0.3 })(state, {
      random: mulberry32(1),
    });

    // then
    const dead = count(state.grid, Tile.DeadTree);
    expect(dead).toBeGreaterThan(240);
    expect(dead).toBeLessThan(360);
  });

  it('leaves nothing it lays prunable', () => {
    // given
    const state = base();
    plantRow(state);

    // when
    floodSwamp({ ...NOISE_UNITS, noise: ramp, standingTrees: 0.5 })(state, {
      random: mulberry32(1),
    });

    // then
    for (let x = 0; x < 40; ++x) {
      if (state.grid.get(x, 0) !== Tile.Tree) {
        expect(state.prunable[x]).toBe(0);
      }
    }
  });

  it('marks the standing trees as not prunable', () => {
    // given
    const state = base();
    plantRow(state);

    // when
    floodSwamp({ noise: flat(-0.3), standingTrees: 1, deadTrees: 0 })(state, {
      random: mulberry32(1),
    });

    // then
    expect(state.prunable.every((mark) => mark === 0)).toBe(true);
  });

  it('floods no tile that is neither free nor the base', () => {
    // given
    const state = base();
    state.grid.set(0, 0, Tile.Road);
    state.reserved[1] = Reserve.Solid;

    // when
    floodSwamp({ noise: flat(-0.9) })(state, { random: mulberry32(1) });

    // then
    expect(state.grid.get(0, 0)).toBe(Tile.Road);
    expect(state.grid.get(1, 0)).toBe(Tile.Grass);
    expect(state.grid.get(2, 0)).toBe(Tile.DeepWater);
  });

  it('lays mud on no reserved tile and no other tile than the base', () => {
    // given
    const state = base();
    state.grid.set(0, 0, Tile.Road);
    state.reserved[1] = Reserve.Solid;

    // when
    floodSwamp({ noise: flat(-0.1) })(state, { random: mulberry32(1) });

    // then
    expect(state.grid.get(0, 0)).toBe(Tile.Road);
    expect(state.grid.get(1, 0)).toBe(Tile.Grass);
    expect(state.grid.get(2, 0)).toBe(Tile.Mud);
  });

  it('lays mud patches on the dry ground', () => {
    // given
    const map = emptyMap({ width: 40, height: 30, tile: Tile.Grass });
    const step = floodSwamp({ noise: flat(1), mudPatches: { level: 0 } });

    // when
    const { grid } = pipeline(map, [step], { random: mulberry32(1) });

    // then
    const mud = count(grid, Tile.Mud);
    expect(mud).toBeGreaterThan(300);
    expect(mud).toBeLessThan(900);
  });

  it('lays no mud patches with a level of -1', () => {
    // given
    const step = floodSwamp({ noise: flat(1), mudPatches: { level: -1 } });

    // when
    const { grid } = pipeline(base, [step], { random: mulberry32(1) });

    // then
    expect(count(grid, Tile.Mud)).toBe(0);
  });

  it('changes only the dry ground with the patch options', () => {
    // given
    const map = emptyMap({ width: 40, height: 30, tile: Tile.Grass });
    const patches = floodSwamp({ mudPatches: { level: 1 } });
    const none = floodSwamp({ mudPatches: { level: -1 } });

    // when
    const withPatches = pipeline(map, [patches], { random: mulberry32(3) });
    const without = pipeline(map, [none], { random: mulberry32(3) });

    // then
    for (let at = 0; at < 1200; ++at) {
      const x = at % 40;
      const y = Math.floor(at / 40);
      const tile = without.grid.get(x, y);
      if (tile !== Tile.Grass) {
        expect(withPatches.grid.get(x, y)).toBe(tile);
      }
    }
  });

  it('lays mud patches only on the base tile', () => {
    // given
    const state = base();
    plantRow(state);
    state.grid.set(0, 0, Tile.Road);

    // when
    floodSwamp({ noise: flat(1), mudPatches: { level: 1 } })(state, {
      random: mulberry32(1),
    });

    // then
    expect(state.grid.get(0, 0)).toBe(Tile.Road);
    expect(count(state.grid, Tile.Tree)).toBe(39);
  });

  it('deepens the shallow water that is there in the deep band', () => {
    // given
    const state = base();
    state.grid.set(0, 0, Tile.ShallowWater);

    // when
    floodSwamp({ noise: flat(-0.9) })(state, { random: mulberry32(1) });

    // then
    expect(state.grid.get(0, 0)).toBe(Tile.DeepWater);
  });

  it('leaves the water that is there as it is above the deep band', () => {
    // given
    const state = base();
    state.grid.set(0, 0, Tile.ShallowWater);
    state.grid.set(1, 0, Tile.DeepWater);

    // when
    floodSwamp({ noise: flat(-0.3), reedDensity: 1 })(state, {
      random: mulberry32(1),
    });

    // then
    expect(state.grid.get(0, 0)).toBe(Tile.ShallowWater);
    expect(state.grid.get(1, 0)).toBe(Tile.DeepWater);
  });

  it('deepens no reserved shallow water', () => {
    // given
    const state = base();
    state.grid.set(0, 0, Tile.ShallowWater);
    state.reserved[0] = Reserve.Solid;

    // when
    floodSwamp({ noise: flat(-0.9) })(state, { random: mulberry32(1) });

    // then
    expect(state.grid.get(0, 0)).toBe(Tile.ShallowWater);
  });

  it('lays the tiles it is given', () => {
    // given
    const step = floodSwamp({
      ...NOISE_UNITS,
      noise: ramp,
      deepLevel: -0.5,
      reedLevel: -0.5,
      waterLevel: 0,
      mudLevel: 0.5,
      mudPatches: { level: -1 },
      reedDensity: 0,
      deepTile: Tile.Wall,
      shallowTile: Tile.Floor,
      mudTile: Tile.Road,
    });

    // when
    const { grid } = pipeline(base, [step], { random: mulberry32(1) });

    // then
    expect(grid.toString()).toBe(
      '#'.repeat(10) + '.'.repeat(10) + '='.repeat(10) + '"'.repeat(10),
    );
  });

  it('makes the same swamp for the same seed', () => {
    // given
    const map = emptyMap({ width: 40, height: 30, tile: Tile.Grass });

    // when
    const first = pipeline(map, [floodSwamp()], { random: mulberry32(7) });
    const second = pipeline(map, [floodSwamp()], { random: mulberry32(7) });

    // then
    expect(first.grid.toString()).toBe(second.grid.toString());
  });

  it('floods part of the map with the defaults', () => {
    // given
    const map = emptyMap({ width: 80, height: 50, tile: Tile.Grass });

    // when
    const { grid } = pipeline(map, [floodSwamp()], { random: mulberry32(1) });

    // then
    const water =
      count(grid, Tile.DeepWater) +
      count(grid, Tile.ShallowWater) +
      count(grid, Tile.Reeds);
    expect(water).toBeGreaterThan(0);
    expect(water).toBeLessThan(4000);
    expect(count(grid, Tile.Mud)).toBeGreaterThan(0);
  });

  it.each([
    ['deepLevel', { deepLevel: -1.5 }],
    ['mudLevel', { mudLevel: 2 }],
    ['reedLevel', { reedLevel: -0.5, deepLevel: -0.4 }],
    ['waterLevel', { waterLevel: 0.1, mudLevel: 0 }],
    ['reedDensity', { reedDensity: 1.5 }],
    ['standingTrees', { standingTrees: -0.1 }],
    ['deadTrees', { deadTrees: 2 }],
    ['mudTile', { mudTile: 256 }],
    ['mudPatches.level', { mudPatches: { level: -2 } }],
    ['mudPatches.scaleX', { mudPatches: { scaleY: 0 } }],
    ['scaleX', { scaleX: 0 }],
  ])('throws a RangeError for a bad %s', (_, options) => {
    // given
    const make = () => floodSwamp(options);

    // when / then
    expect(make).toThrow(RangeError);
  });
});
