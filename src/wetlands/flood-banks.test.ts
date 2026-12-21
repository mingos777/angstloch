import { describe, expect, it } from 'vitest';
import type { DistanceMetric } from '../core/distance-metric';
import type { Grid } from '../core/grid';
import { Tile } from '../core/tile';
import { plantTrees } from '../forest/plant-trees';
import type { NoiseFunction } from '../noise/noise-function';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import type { Road } from '../roads/road';
import { layStreams } from '../streams/lay-streams';
import { mulberry32 } from '../test-helpers/mulberry32';
import { floodBanks } from './flood-banks';
import type { FloodBanksOptions } from './flood-banks-options';

/** A stream one tile wide down the left edge of a map of the given height. */
function leftStream(height: number): Road {
  const points = Array.from({ length: height }, (_, y) => ({ x: 0, y }));
  return { kind: 'road', width: 1, points };
}

/** A grass map with a stream down its left edge, laid on the grid and in the extra. */
function streamMap(width: number, height: number) {
  const state = emptyMap({ width, height, tile: Tile.Grass })();
  for (let y = 0; y < height; ++y) {
    state.grid.set(0, y, Tile.ShallowWater);
  }
  return { ...state, streams: [leftStream(height)] };
}

/** A noise level everywhere. */
function flat(level: number): NoiseFunction {
  return () => level;
}

/** How far into the row the flood reaches: the last tile that is not grass. */
function floodWidth(grid: Grid, y: number): number {
  let last = 0;
  for (let x = 0; x < grid.width; ++x) {
    if (grid.get(x, y) !== Tile.Grass) {
      last = x;
    }
  }
  return last;
}

/** Floods the stream map with the options, and returns its grid. */
function flood(options: FloodBanksOptions, width = 40, height = 1): Grid {
  const state = streamMap(width, height);
  floodBanks(options)(state, { random: mulberry32(1) });
  return state.grid;
}

const STRAIGHT: FloodBanksOptions = {
  roughness: 0,
  reach: { min: 10, max: 10 },
};

/** The tiles of water, reeds and dead trees on a grid: what a flood lays. */
const FLOODED: readonly Tile[] = [
  Tile.ShallowWater,
  Tile.DeepWater,
  Tile.Reeds,
  Tile.DeadTree,
];

function water(grid: Grid): number {
  let total = 0;
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      total += FLOODED.includes(grid.get(x, y)) ? 1 : 0;
    }
  }
  return total;
}

/** A wide stretch of mud beside a stream down the left edge, with the pools asked for. */
const POOLED: FloodBanksOptions = {
  roughness: 0,
  reach: { min: 20, max: 20 },
  pools: { count: { min: 3, max: 3 }, size: { min: 3, max: 3 } },
};

/** The pieces of pool water on a grid, off the stream on the left edge, joined 8-way. */
function poolPieces(grid: Grid): number {
  const seen = new Set<number>();
  let pieces = 0;
  const wet = (x: number, y: number) =>
    x > 0 && grid.inBounds(x, y) && FLOODED.includes(grid.get(x, y));
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      if (!wet(x, y) || seen.has(y * grid.width + x)) {
        continue;
      }
      ++pieces;
      const pending = [[x, y] as const];
      seen.add(y * grid.width + x);
      for (let next = pending.pop(); next; next = pending.pop()) {
        const [px, py] = next;
        for (let ny = py - 1; ny <= py + 1; ++ny) {
          for (let nx = px - 1; nx <= px + 1; ++nx) {
            if (wet(nx, ny) && !seen.has(ny * grid.width + nx)) {
              seen.add(ny * grid.width + nx);
              pending.push([nx, ny]);
            }
          }
        }
      }
    }
  }
  return pieces;
}

describe('floodBanks', () => {
  it('lays mud beside the stream as far as the slope stays below mudLevel', () => {
    // given
    const options = STRAIGHT;

    // when
    const grid = flood(options);

    // then
    expect(grid.toString()).toBe('~' + ','.repeat(6) + '"'.repeat(33));
  });

  it('lays no mud beyond the reach', () => {
    // given
    const options: FloodBanksOptions = {
      roughness: 1,
      noise: flat(-1),
      reach: { min: 5, max: 5 },
    };

    // when
    const grid = flood(options);

    // then
    expect(grid.toString()).toBe('~,,,,' + '"'.repeat(35));
  });

  it('leaves the water of the stream as it is', () => {
    // given
    const options: FloodBanksOptions = { roughness: 1, noise: flat(-1) };

    // when
    const grid = flood(options);

    // then
    expect(grid.get(0, 0)).toBe(Tile.ShallowWater);
  });

  it('leaves the trees on the mud', () => {
    // given
    const state = streamMap(40, 1);
    state.grid.set(3, 0, Tile.Tree);
    state.prunable[3] = 1;

    // when
    floodBanks(STRAIGHT)(state, { random: mulberry32(1) });

    // then
    expect(state.grid.get(3, 0)).toBe(Tile.Tree);
    expect(state.grid.get(2, 0)).toBe(Tile.Mud);
  });

  it('lays no mud on a reserved tile', () => {
    // given
    const state = streamMap(40, 1);
    state.reserved[2] = Reserve.Solid;

    // when
    floodBanks(STRAIGHT)(state, { random: mulberry32(1) });

    // then
    expect(state.grid.get(2, 0)).toBe(Tile.Grass);
  });

  it('lays the mud tile it is given', () => {
    // given
    const options: FloodBanksOptions = { ...STRAIGHT, mudTile: Tile.Floor };

    // when
    const grid = flood(options);

    // then
    expect(grid.get(1, 0)).toBe(Tile.Floor);
  });

  it('reads the water from the streams, not from the grid', () => {
    // given
    const state = streamMap(40, 1);
    state.grid.set(30, 0, Tile.ShallowWater);

    // when
    floodBanks(STRAIGHT)(state, { random: mulberry32(1) });

    // then
    expect(state.grid.get(29, 0)).toBe(Tile.Grass);
    expect(state.grid.get(31, 0)).toBe(Tile.Grass);
  });

  it('drifts the reach between its two ends', () => {
    // given
    const options: FloodBanksOptions = {
      roughness: 1,
      noise: flat(-1),
      reach: { min: 2, max: 12 },
      reachScale: 5,
    };

    // when
    const grid = flood(options, 20, 60);

    // then
    const widths = Array.from({ length: 60 }, (_, y) => floodWidth(grid, y));
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...widths)).toBeLessThanOrEqual(11);
    expect(Math.max(...widths)).toBeGreaterThan(Math.min(...widths));
  });

  it.each<DistanceMetric>(['chebyshev', 'manhattan'])(
    'measures the reach with the %s distance',
    (distance) => {
      // given
      const state = emptyMap({ width: 11, height: 11, tile: Tile.Grass })();
      const streams: Road[] = [
        { kind: 'road', width: 1, points: [{ x: 5, y: 5 }] },
      ];
      const options: FloodBanksOptions = {
        roughness: 1,
        noise: flat(-1),
        reach: { min: 3, max: 3 },
        distance,
      };

      // when
      floodBanks(options)({ ...state, streams }, { random: mulberry32(1) });

      // then
      expect(state.grid.get(7, 7)).toBe(
        distance === 'chebyshev' ? Tile.Mud : Tile.Grass,
      );
    },
  );

  it('floods part of the banks of a forest with the defaults', () => {
    // given
    const map = emptyMap({ width: 80, height: 40, tile: Tile.Grass });

    // when
    const { grid } = pipeline(map, [plantTrees(), layStreams(), floodBanks()], {
      random: mulberry32(1),
    });

    // then
    const ascii = grid.toString();
    expect(ascii).toContain(',');
    expect(ascii.split(',').length - 1).toBeLessThan(1600);
  });

  it('lays no water in a forest with the defaults', () => {
    // given
    const map = emptyMap({ width: 80, height: 40, tile: Tile.Grass });
    const before = pipeline(map, [plantTrees(), layStreams()], {
      random: mulberry32(1),
    });

    // when
    const after = pipeline(map, [plantTrees(), layStreams(), floodBanks()], {
      random: mulberry32(1),
    });

    // then
    expect(water(after.grid)).toBe(water(before.grid));
  });

  it('makes the same banks for the same seed', () => {
    // given
    const map = emptyMap({ width: 60, height: 30, tile: Tile.Grass });
    const steps = [plantTrees(), layStreams(), floodBanks()];

    // when
    const first = pipeline(map, steps, { random: mulberry32(7) });
    const second = pipeline(map, steps, { random: mulberry32(7) });

    // then
    expect(first.grid.toString()).toBe(second.grid.toString());
  });

  it('must come after the streams', () => {
    // given
    const map = emptyMap({ width: 20, height: 20, tile: Tile.Grass });

    // when
    const run = () => pipeline(map, [floodBanks() as never]);

    // then
    expect(run).toThrow();
  });

  it.each([
    ['reach', { reach: { min: 0, max: 4 } }],
    ['reach order', { reach: { min: 6, max: 4 } }],
    ['roughness', { roughness: 1.5 }],
    ['distance', { distance: 'far' as DistanceMetric }],
    ['mudLevel', { mudLevel: 1.5 }],
    ['mudTile', { mudTile: 99 as Tile }],
    ['reachScale', { reachScale: 0 }],
    ['scaleX', { scaleX: 0 }],
  ])('throws a RangeError for a bad %s', (_, options) => {
    // given
    const make = () => floodBanks(options);

    // when / then
    expect(make).toThrow(RangeError);
  });

  describe('pools', () => {
    it('lays the pools the count asks for, apart from each other', () => {
      // given
      const options = POOLED;

      // when
      const grid = flood(options, 40, 40);

      // then
      expect(poolPieces(grid)).toBe(3);
    });

    it('keeps a tile of mud between a pool and the stream', () => {
      // given
      const options = POOLED;

      // when
      const grid = flood(options, 40, 40);

      // then
      for (let y = 0; y < 40; ++y) {
        expect(grid.get(1, y)).toBe(Tile.Mud);
      }
    });

    it('rims every pool with mud', () => {
      // given
      const options = POOLED;

      // when
      const grid = flood(options, 40, 40);

      // then
      for (let y = 0; y < 40; ++y) {
        for (let x = 1; x < 40; ++x) {
          if (!FLOODED.includes(grid.get(x, y))) {
            continue;
          }
          for (let ny = y - 1; ny <= y + 1; ++ny) {
            for (let nx = x - 1; nx <= x + 1; ++nx) {
              expect([Tile.Mud, ...FLOODED]).toContain(grid.get(nx, ny));
            }
          }
        }
      }
    });

    it('gives a pool a deep core', () => {
      // given
      const options = POOLED;

      // when
      const grid = flood(options, 40, 40);

      // then
      expect(grid.toString()).toContain('≈');
    });

    it('leaves the mud as it is round the pools', () => {
      // given
      const without = flood({ ...POOLED, pools: {} }, 40, 40);

      // when
      const grid = flood(POOLED, 40, 40);

      // then
      for (let y = 0; y < 40; ++y) {
        for (let x = 0; x < 40; ++x) {
          if (!FLOODED.includes(grid.get(x, y))) {
            expect(grid.get(x, y)).toBe(without.get(x, y));
          }
        }
      }
    });

    it('lays fewer pools when the mud has no room for more', () => {
      // given
      const options: FloodBanksOptions = {
        ...POOLED,
        pools: { count: { min: 50, max: 50 } },
      };

      // when
      const grid = flood(options, 40, 40);

      // then
      expect(poolPieces(grid)).toBeGreaterThan(0);
      expect(poolPieces(grid)).toBeLessThan(50);
    });

    it.each([
      ['pools.count', { count: { min: -1, max: 2 } }],
      ['pools.size', { size: { min: 0, max: 2 } }],
      ['pools.reedLevel', { reedLevel: 0.5 }],
      ['pools.deepLevel', { deepLevel: -0.1, reedLevel: -0.3 }],
      ['pools.deadTrees', { deadTrees: 2 }],
      ['pools.deepTile', { deepTile: 99 as Tile }],
    ])('throws a RangeError for a bad %s', (name, pools) => {
      // given
      const make = () => floodBanks({ pools });

      // when / then
      expect(make).toThrow(RangeError);
      expect(make).toThrow(name);
    });
  });
});
