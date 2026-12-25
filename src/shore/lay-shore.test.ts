import { describe, expect, it } from 'vitest';
import type { Grid } from '../core/grid';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { plantTrees } from '../forest/plant-trees';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { layRoads } from '../streams/lay-roads';
import { layStreams } from '../streams/lay-streams';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layShore } from './lay-shore';
import type { LayShoreOptions } from './lay-shore-options';

const base = emptyMap({ width: 60, height: 40, tile: Tile.Grass });
const small = emptyMap({ width: 20, height: 3, tile: Tile.Grass });
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

/** A straight coast with the sea on the right, half of the map, with bands of fixed widths. */
const STRAIGHT: LayShoreOptions = {
  angle: 0,
  reach: { min: 0.5, max: 0.5 },
  windiness: 0,
  shoreWidth: { min: 3, max: 3 },
  sandWidth: { min: 2, max: 2 },
};

function isSea(grid: Grid, x: number, y: number): boolean {
  const tile = grid.get(x, y);
  return tile === Tile.ShallowWater || tile === Tile.DeepWater;
}

/** The number of tiles of each of the pieces, joined along edges, of the tiles that `accepts` picks. */
function pieceSizes(
  grid: Grid,
  accepts: (x: number, y: number) => boolean,
): number[] {
  const seen = new Set<number>();
  const sizes: number[] = [];
  for (let start = 0; start < grid.width * grid.height; ++start) {
    const pending = [start];
    let size = 0;
    for (let at = pending.pop(); at !== undefined; at = pending.pop()) {
      const x = at % grid.width;
      const y = Math.floor(at / grid.width);
      if (seen.has(at) || !accepts(x, y)) {
        continue;
      }
      seen.add(at);
      ++size;
      for (const [nx, ny] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ] as const) {
        if (grid.inBounds(nx, ny)) {
          pending.push(ny * grid.width + nx);
        }
      }
    }
    if (size > 0) {
      sizes.push(size);
    }
  }
  return sizes;
}

describe('layShore', () => {
  it('lays sand, shallow water and deep water in bands of the given widths', () => {
    // given
    const shore = layShore(STRAIGHT);

    // when
    const { grid } = pipeline(small, [shore], { random: mulberry32(1) });

    // then
    expect(grid.toString().split('\n')).toEqual(
      Array.from({ length: 3 }, () => '""""""""::~~~≈≈≈≈≈≈≈'),
    );
  });

  it('lays no sand and no shallows with widths of 0', () => {
    // given
    const none = { min: 0, max: 0 };
    const shore = layShore({ ...STRAIGHT, shoreWidth: none, sandWidth: none });

    // when
    const { grid } = pipeline(small, [shore], { random: mulberry32(1) });

    // then
    expect(grid.toString().split('\n')[0]).toBe('""""""""""≈≈≈≈≈≈≈≈≈≈');
  });

  it("lays the caller's tiles", () => {
    // given
    const shore = layShore({
      ...STRAIGHT,
      sandTile: 200,
      shallowTile: 201,
      deepTile: 202,
    });

    // when
    const { grid } = pipeline(small, [shore], { random: mulberry32(1) });

    // then
    expect([grid.get(8, 0), grid.get(10, 0), grid.get(13, 0)]).toEqual([
      200, 201, 202,
    ]);
  });

  it('clears the trees under the sand, and leaves nothing prunable there', () => {
    // given
    const steps = [
      plantTrees({ density: { min: 1, max: 1 } }),
      layShore(STRAIGHT),
    ];

    // when
    const { grid, prunable } = pipeline(small, steps, {
      random: mulberry32(1),
    });

    // then
    expect([grid.get(7, 0), grid.get(8, 0)]).toEqual([Tile.Tree, Tile.Sand]);
    expect([prunable[7], prunable[8]]).toEqual([1, 0]);
  });

  it('clears the trees of the verge behind the sand', () => {
    // given
    const steps = [
      plantTrees({ density: { min: 1, max: 1 } }),
      layShore({ ...STRAIGHT, clearance: 2 }),
    ];

    // when
    const { grid } = pipeline(small, steps, { random: mulberry32(1) });

    // then
    expect(grid.toString().split('\n')[0]).toBe('TTTTTT""::~~~≈≈≈≈≈≈≈');
  });

  it('keeps the sea and the land in one piece each, whatever the angle', () => {
    // given
    const shore = layShore({ windiness: 1 });

    // when
    const pieces = SEEDS.map((seed) => {
      const { grid } = pipeline(base, [shore], { random: mulberry32(seed) });
      return [
        pieceSizes(grid, (x, y) => isSea(grid, x, y)).length,
        pieceSizes(grid, (x, y) => !isSea(grid, x, y)).length,
      ];
    });

    // then
    expect(pieces).toEqual(SEEDS.map(() => [1, 1]));
  });

  it('reports a coast from border to border, each tile next to the last', () => {
    // given
    const onBorder = ({ x, y }: Point) =>
      x === 0 || y === 0 || x === 59 || y === 39;
    const shore = layShore({ windiness: 1 });

    // when
    const coasts = SEEDS.map(
      (seed) =>
        pipeline(base, [shore], { random: mulberry32(seed) }).shore.coast,
    );

    // then
    for (const coast of coasts) {
      const [first, last] = [coast[0], coast.at(-1)];
      expect(first && last && onBorder(first) && onBorder(last)).toBe(true);
      for (const [index, { x, y }] of coast.slice(1).entries()) {
        const before = coast[index] as Point;
        expect(Math.abs(x - before.x) + Math.abs(y - before.y)).toBe(1);
      }
    }
  });

  it('reports exactly the tiles of the sea that touch the land as the coast', () => {
    // given
    const shore = layShore({ windiness: 1 });

    // when
    const maps = SEEDS.map((seed) =>
      pipeline(base, [shore], { random: mulberry32(seed) }),
    );

    // then
    for (const { grid, shore: laid } of maps) {
      const touching = new Set<string>();
      for (let y = 0; y < grid.height; ++y) {
        for (let x = 0; x < grid.width; ++x) {
          const byLand = [-1, 0, 1].some((dy) =>
            [-1, 0, 1].some(
              (dx) =>
                grid.inBounds(x + dx, y + dy) && !isSea(grid, x + dx, y + dy),
            ),
          );
          if (isSea(grid, x, y) && byLand) {
            touching.add(`${String(x)},${String(y)}`);
          }
        }
      }
      const listed = new Set(
        laid.coast.map(({ x, y }) => `${String(x)},${String(y)}`),
      );
      expect(listed).toEqual(touching);
    }
  });

  it('reports the tiles of the beach', () => {
    // given
    const step = layShore(STRAIGHT);

    // when
    const { shore } = pipeline(small, [step], { random: mulberry32(1) });

    // then
    expect(shore.sand).toEqual(
      [0, 1, 2].flatMap((y) => [
        { x: 8, y },
        { x: 9, y },
      ]),
    );
  });

  it('reports the angle it was given', () => {
    // given
    const step = layShore({ angle: 135 });

    // when
    const { shore } = pipeline(base, [step], { random: mulberry32(1) });

    // then
    expect(shore.angle).toBe(135);
  });

  it('makes the same map for the same seed', () => {
    // given
    const step = layShore();

    // when
    const [one, other] = [1, 1].map((seed) =>
      pipeline(base, [step], { random: mulberry32(seed) }).grid.toString(),
    );

    // then
    expect(one).toBe(other);
  });

  it('copes with a map of a single tile', () => {
    // given
    const tiny = emptyMap({ width: 1, height: 1, tile: Tile.Grass });

    // when
    const { shore } = pipeline(tiny, [layShore()], { random: mulberry32(1) });

    // then
    expect(shore.coast).toEqual([]);
  });

  it.each([
    ['streams', layStreams()],
    ['roads', layRoads()],
    ['another shore', layShore()],
  ])('refuses to run after %s, without retrying', (_, before) => {
    // given
    let runs = 0;
    const steps = [before, layShore()];

    // when
    const build = () =>
      pipeline(base, steps, {
        random: mulberry32(1),
        onStep: () => {
          ++runs;
        },
      });

    // then
    expect(build).toThrow(TypeError);
    expect(runs).toBe(1);
  });

  it.each<[string, LayShoreOptions]>([
    ['angle', { angle: Infinity }],
    ['reach.min', { reach: { min: 0, max: 0.5 } }],
    ['reach.max', { reach: { min: 0.5, max: 1 } }],
    ['reach.min', { reach: { min: 0.5, max: 0.4 } }],
    ['windiness', { windiness: 2 }],
    ['shoreWidth.min', { shoreWidth: { min: -1, max: 1 } }],
    ['sandWidth.max', { sandWidth: { min: 0, max: 1.5 } }],
    ['shallowTile', { shallowTile: 256 }],
    ['deepTile', { deepTile: -1 }],
    ['sandTile', { sandTile: 1.5 }],
    ['clearance', { clearance: -1 }],
  ])('throws a RangeError at once for a bad %s', (name, options) => {
    // given
    const make = () => layShore(options);

    // when, then
    expect(make).toThrow(RangeError);
    expect(make).toThrow(name);
  });
});
