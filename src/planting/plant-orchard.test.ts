import { describe, expect, it } from 'vitest';
import type { Area } from '../core/area';
import type { Grid } from '../core/grid';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { isFree } from '../pipeline/is-free';
import { pipeline } from '../pipeline/pipeline';
import type { Plot } from '../pipeline/plot';
import { Reserve } from '../pipeline/reserve';
import { reserveTile } from '../pipeline/reserve-tile';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layRoads } from '../streams/lay-roads';
import { layStreets } from '../town/lay-streets';
import { layHedges } from './lay-hedges';
import { plantOrchard } from './plant-orchard';
import type { PlantOrchardOptions } from './plant-orchard-options';

const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);

const grassMap = (width: number, height: number) =>
  emptyMap({ width, height, tile: Tile.Grass });

/** An orchard with a tree on every place, on a map of its own. */
const orchard = (
  width: number,
  height: number,
  options: PlantOrchardOptions = {},
  seed = 1,
) =>
  pipeline(grassMap(width, height), [plantOrchard({ fill: 1, ...options })], {
    random: mulberry32(seed),
  }).grid;

/** Sets one tile, reserved or not. */
const put = ({ x, y }: Point, tile: Tile, reserve?: Reserve) =>
  step('put', {}, (state) => {
    stampTile(state, x, y, tile);
    if (reserve !== undefined) {
      reserveTile(state, x, y, reserve);
    }
    return {};
  });

/** Marks fields as plots. */
const mark = (...areas: Area[]) =>
  step<object, { plots: Plot[] }>('mark', { adds: ['plots'] }, () => ({
    plots: areas.map((area) => ({ kind: 'field', area })),
  }));

/** The rows of the map as text, `T` for a tree and `.` for the rest. */
const rowsOf = (grid: Grid) =>
  Array.from({ length: grid.height }, (_, y) =>
    Array.from({ length: grid.width }, (_, x) =>
      grid.get(x, y) === Tile.Tree ? 'T' : '.',
    ).join(''),
  );

const treesOf = (grid: Grid): Point[] =>
  Array.from({ length: grid.width * grid.height }, (_, at) => ({
    x: at % grid.width,
    y: Math.floor(at / grid.width),
  })).filter(({ x, y }) => grid.get(x, y) === Tile.Tree);

describe('plantOrchard', () => {
  it('fills a field with trees in line, with passages between the rows', () => {
    // when
    const grid = orchard(9, 7);

    // then
    expect(rowsOf(grid)).toEqual([
      'T.T.T.T.T',
      '.........',
      '.........',
      'T.T.T.T.T',
      '.........',
      '.........',
      'T.T.T.T.T',
    ]);
  });

  it('runs the rows along the longer side of the field', () => {
    // when
    const grid = orchard(4, 7);

    // then
    expect(rowsOf(grid)).toEqual([
      'T..T',
      '....',
      'T..T',
      '....',
      'T..T',
      '....',
      'T..T',
    ]);
  });

  it('takes the gap and the passage from the options, and centers the grid', () => {
    // when
    const grid = orchard(9, 4, { gap: 2, passage: 1 });

    // then
    expect(rowsOf(grid)).toEqual([
      '.T..T..T.',
      '.........',
      '.T..T..T.',
      '.........',
    ]);
  });

  it('leaves places empty by fill', () => {
    // when
    const full = treesOf(orchard(60, 40));
    const sparse = treesOf(orchard(60, 40, { fill: 0.5 }));
    const none = treesOf(orchard(60, 40, { fill: 0 }));

    // then
    expect(sparse.length / full.length).toBeGreaterThan(0.4);
    expect(sparse.length / full.length).toBeLessThan(0.6);
    expect(none).toEqual([]);
  });

  it('moves trees along their row only by the irregularity', () => {
    // given
    const options = { gap: 2, irregularity: 0.5 };

    for (const seed of SEEDS) {
      // when
      const trees = treesOf(orchard(31, 10, options, seed));

      // then
      expect(trees.every(({ y }) => y % 3 === 0)).toBe(true);
      expect(trees.some(({ x }) => x % 3 !== 0)).toBe(true);
    }
  });

  it('leaves a hole for what is in the way and shifts nothing', () => {
    // given
    const steps = [
      put({ x: 2, y: 0 }, Tile.Road),
      put({ x: 4, y: 3 }, Tile.Grass, Reserve.Solid),
      plantOrchard({ fill: 1 }),
    ];

    // when
    const { grid } = pipeline(grassMap(9, 4), steps, {
      random: mulberry32(1),
    });

    // then
    expect(rowsOf(grid)).toEqual([
      'T...T.T.T',
      '.........',
      '.........',
      'T.T...T.T',
    ]);
    expect(grid.get(2, 0)).toBe(Tile.Road);
  });

  it('keeps 2 tiles clear straight in front of a door', () => {
    // given
    const steps = [
      put({ x: 4, y: 2 }, Tile.Door),
      plantOrchard({ fill: 1, clearance: 0, passage: 1 }),
    ];

    // when
    const { grid } = pipeline(grassMap(9, 5), steps, {
      random: mulberry32(1),
    });

    // then
    expect(rowsOf(grid)).toEqual([
      'T.T...T.T',
      '.........',
      'T.......T',
      '.........',
      'T.T...T.T',
    ]);
  });

  it('keeps out of the openings of hedges, and from in front of them', () => {
    // given
    const hedge = 130;
    let checked = 0;

    for (const seed of SEEDS) {
      // when
      const { grid, hedges } = pipeline(
        grassMap(60, 40),
        [
          layStreets(),
          layHedges({ around: 1, tile: hedge }),
          plantOrchard({ fill: 1, passage: 1 }),
        ],
        { random: mulberry32(seed) },
      );

      // then
      const openings = hedges.flatMap((laid) => laid.openings);
      for (const { x, y, width, height } of openings) {
        for (let dy = 0; dy < height; ++dy) {
          for (let dx = 0; dx < width; ++dx) {
            ++checked;
            for (const [sx, sy] of [
              [0, 0],
              [1, 0],
              [2, 0],
              [-1, 0],
              [-2, 0],
              [0, 1],
              [0, 2],
              [0, -1],
              [0, -2],
            ] as const) {
              expect(grid.get(x + dx + sx, y + dy + sy)).not.toBe(Tile.Tree);
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('gives each plot a grid of its own, and plants no other ground', () => {
    // given
    const fields = [
      { x: 1, y: 1, width: 7, height: 4 },
      { x: 10, y: 0, width: 4, height: 5 },
    ];

    // when
    const { grid, plots } = pipeline(
      grassMap(15, 6),
      [mark(...fields), plantOrchard({ fill: 1, area: { plots: ['field'] } })],
      { random: mulberry32(1) },
    );

    // then
    expect(rowsOf(grid)).toEqual([
      '..........T..T.',
      '.T.T.T.T.......',
      '..........T..T.',
      '...............',
      '.T.T.T.T..T..T.',
      '...............',
    ]);
    expect(plots.map(({ usedBy }) => usedBy)).toEqual([
      'plantOrchard',
      'plantOrchard',
    ]);
  });

  it('plants as many fields as the count, each of the size of the area', () => {
    // given
    const size = { min: 7, max: 7 };

    // when
    const grid = orchard(60, 30, {
      area: { width: size, height: size },
      count: { min: 3, max: 3 },
    });

    // then
    expect(treesOf(grid)).toHaveLength(3 * 4 * 3);
  });

  it('plants a tile of its own', () => {
    // when
    const grid = orchard(5, 5, { tile: 140 });

    // then
    expect(grid.get(0, 0)).toBe(140);
  });

  it('is cleared from the verge of a later road, and nowhere else', () => {
    // given
    const field = plantOrchard();
    const road = { angle: 90, width: { min: 1, max: 1 } };
    const mapWith = (clearance: number) =>
      pipeline(grassMap(40, 20), [field, layRoads({ ...road, clearance })], {
        random: mulberry32(1),
      }).grid;

    // when
    const [bare, cleared] = [mapWith(0), mapWith(2)];

    // then
    const isNearRoad = (x: number, y: number) =>
      [-2, -1, 0, 1, 2].some((dy) =>
        [-2, -1, 0, 1, 2].some(
          (dx) =>
            cleared.inBounds(x + dx, y + dy) &&
            cleared.get(x + dx, y + dy) === Tile.Road,
        ),
      );
    let removed = 0;
    for (let y = 0; y < 20; ++y) {
      for (let x = 0; x < 40; ++x) {
        if (bare.get(x, y) !== Tile.Tree) {
          continue;
        }
        const near = isNearRoad(x, y);
        removed += near ? 1 : 0;
        expect(cleared.get(x, y)).toBe(near ? Tile.Grass : Tile.Tree);
      }
    }
    expect(removed).toBeGreaterThan(5);
  });

  it('leaves its trees as free ground for later steps to build on', () => {
    // when
    const state = pipeline(grassMap(9, 7), [plantOrchard({ fill: 1 })], {
      random: mulberry32(1),
    });

    // then
    const trees = Array.from({ length: 63 }, (_, at) => ({
      x: at % 9,
      y: Math.floor(at / 9),
    })).filter(({ x, y }) => state.grid.get(x, y) === Tile.Tree);
    expect(trees.length).toBeGreaterThan(0);
    expect(trees.every(({ x, y }) => isFree(state, x, y))).toBe(true);
  });

  it.each([
    ['gap', { gap: 0 }],
    ['passage', { passage: 0 }],
    ['fill', { fill: 1.1 }],
    ['irregularity', { irregularity: -0.1 }],
    ['tile', { tile: 256 }],
  ])('throws a RangeError for a bad %s', (name, options) => {
    // when
    const make = () => plantOrchard(options);

    // then
    expect(make).toThrow(RangeError);
    expect(make).toThrow(name);
  });

  it('throws a RangeError for an area larger than the map', () => {
    // given
    const made = plantOrchard({ area: { width: { min: 20, max: 20 } } });

    // when
    const run = () => pipeline(grassMap(10, 10), [made]);

    // then
    expect(run).toThrow(RangeError);
  });
});
