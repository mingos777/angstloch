import { describe, expect, it } from 'vitest';
import type { Area } from '../core/area';
import type { Grid } from '../core/grid';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import type { Plot } from '../pipeline/plot';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layRoads } from '../streams/lay-roads';
import { layTownWall } from '../town/lay-town-wall';
import { plantVineyard } from './plant-vineyard';
import type { PlantVineyardOptions } from './plant-vineyard-options';

const grassMap = (width: number, height: number) =>
  emptyMap({ width, height, tile: Tile.Grass });

/** Solid straight rows across a map of their own. */
const vineyard = (
  width: number,
  height: number,
  options: PlantVineyardOptions = {},
  seed = 1,
) =>
  pipeline(
    grassMap(width, height),
    [
      plantVineyard({
        angle: 0,
        bend: { min: 0, max: 0 },
        fill: 1,
        ...options,
      }),
    ],
    { random: mulberry32(seed) },
  ).grid;

/** Sets one tile. */
const put = ({ x, y }: Point, tile: Tile) =>
  step('put', {}, (state) => {
    stampTile(state, x, y, tile);
    return {};
  });

/** Marks fields as plots. */
const mark = (...areas: Area[]) =>
  step<object, { plots: Plot[] }>('mark', { adds: ['plots'] }, () => ({
    plots: areas.map((area) => ({ kind: 'field', area })),
  }));

/** The rows of the map as text, `V` for a vine and `.` for the rest. */
const rowsOf = (grid: Grid) =>
  Array.from({ length: grid.height }, (_, y) =>
    Array.from({ length: grid.width }, (_, x) =>
      grid.get(x, y) === Tile.Vine ? 'V' : '.',
    ).join(''),
  );

const countVines = (grid: Grid) => rowsOf(grid).join('').split('V').length - 1;

describe('plantVineyard', () => {
  it('fills a field with solid rows, inside a headland', () => {
    // when
    const grid = vineyard(7, 7);

    // then
    expect(rowsOf(grid)).toEqual([
      '.......',
      '.VVVVV.',
      '.......',
      '.VVVVV.',
      '.......',
      '.VVVVV.',
      '.......',
    ]);
  });

  it('takes the headland and the passage from the options', () => {
    // when
    const grid = vineyard(8, 8, { headland: 2, passage: 2 });

    // then
    expect(rowsOf(grid)).toEqual([
      '........',
      '........',
      '..VVVV..',
      '........',
      '........',
      '..VVVV..',
      '........',
      '........',
    ]);
  });

  it('plants nothing in a field that is all headland', () => {
    // when
    const grid = vineyard(20, 4, { headland: 2 });

    // then
    expect(countVines(grid)).toBe(0);
  });

  it('measures the headland from a wall round the map', () => {
    // given
    const steps = [
      layTownWall({ inset: 0 }),
      plantVineyard({ angle: 0, fill: 1 }),
    ];

    // when
    const { grid } = pipeline(grassMap(30, 20), steps, {
      random: mulberry32(1),
    });

    // then
    expect(rowsOf(grid)[1]).not.toContain('V');
    expect(rowsOf(grid)[2]).toContain('V');
    expect(rowsOf(grid).every((row) => !row.startsWith('.V'))).toBe(true);
  });

  it('closes the corners of slanted rows, unless creatures move in 4 directions', () => {
    // when
    const [byDefault, chebyshev, manhattan] = [
      undefined,
      'chebyshev' as const,
      'manhattan' as const,
    ].map((movement) => rowsOf(vineyard(8, 6, { angle: 45, movement })));

    // then
    expect(manhattan).toEqual([
      '........',
      '.V..V...',
      '..V..V..',
      '...V..V.',
      '.V..V...',
      '........',
    ]);
    expect(chebyshev?.[2]).toContain('VV');
    expect(byDefault).toEqual(chebyshev);
  });

  it('leaves gaps in the rows by fill', () => {
    // when
    const [full, half, none] = [1, 0.5, 0].map((fill) =>
      countVines(vineyard(60, 40, { fill })),
    );

    // then
    expect((half ?? 0) / (full ?? 1)).toBeGreaterThan(0.45);
    expect((half ?? 0) / (full ?? 1)).toBeLessThan(0.55);
    expect(none).toBe(0);
  });

  it('bends the rows of each field by a curve of its own', () => {
    // given
    const fields = [0, 60].map((x) => ({ x, y: 0, width: 60, height: 20 }));
    const steps = [
      mark(...fields),
      plantVineyard({
        angle: 0,
        bend: { min: 20, max: 20 },
        crossPaths: false,
        fill: 1,
        area: { plots: ['field'] },
      }),
    ];

    // when
    const { grid } = pipeline(grassMap(120, 20), steps, {
      random: mulberry32(1),
    });

    // then
    const [left, right] = [0, 60].map((x) =>
      rowsOf(grid).map((row) => row.slice(x, x + 60)),
    );
    // no straight row runs all along its field
    expect(left?.some((row) => row.includes('V'.repeat(58)))).toBe(false);
    expect(left).not.toEqual(right);
  });

  it('bends some fields by default, and never by much', () => {
    // when
    const maps = Array.from({ length: 10 }, (_, seed) =>
      rowsOf(
        vineyard(80, 20, { bend: undefined, crossPaths: false }, seed + 1),
      ),
    );

    // then
    const straight = maps.filter((rows) =>
      rows.some((row) => row.includes('V'.repeat(78))),
    );
    expect(straight.length).toBeLessThan(10);
    for (const row of maps.flat().filter((each) => each.includes('V'))) {
      // the rows step seldom: at 8 degrees about every 7 tiles
      expect(Math.max(...row.split('.').map((v) => v.length))).toBeGreaterThan(
        5,
      );
    }
  });

  it('breaks the rows for cross paths by default', () => {
    // when
    const [row] = rowsOf(vineyard(60, 3)).slice(1);

    // then
    const stretches = row?.split('.').filter((stretch) => stretch !== '') ?? [];
    expect(stretches.length).toBeGreaterThan(2);
    expect(Math.max(...stretches.map(({ length }) => length))).toBeLessThan(19);
  });

  it('makes no cross paths when they are false', () => {
    // when
    const grid = vineyard(60, 3, { crossPaths: false });

    // then
    expect(rowsOf(grid)[1]).toBe(`.${'V'.repeat(58)}.`);
  });

  it('takes the spacing and the width of the cross paths from the options', () => {
    // given
    const crossPaths = {
      spacing: { min: 4, max: 4 },
      width: { min: 2, max: 2 },
    };

    // when
    const grid = vineyard(12, 3, { crossPaths });

    // then
    expect(rowsOf(grid)[1]).toBe('.VVVV..VVVV.');
  });

  it('draws the spacing of the cross paths for each field', () => {
    // given
    const fields = Array.from({ length: 6 }, (_, i) => ({
      x: 0,
      y: i * 3,
      width: 60,
      height: 3,
    }));
    const steps = [
      mark(...fields),
      plantVineyard({
        angle: 0,
        bend: { min: 0, max: 0 },
        fill: 1,
        area: { plots: ['field'] },
      }),
    ];

    // when
    const { grid } = pipeline(grassMap(60, 18), steps, {
      random: mulberry32(1),
    });

    // then
    const rows = rowsOf(grid).filter((row) => row.includes('V'));
    expect(rows).toHaveLength(6);
    expect(new Set(rows).size).toBeGreaterThan(1);
  });

  it('draws a random angle for each field', () => {
    // given
    const fields = [
      { x: 0, y: 0, width: 20, height: 20 },
      { x: 20, y: 0, width: 20, height: 20 },
    ];
    const steps = [
      mark(...fields),
      plantVineyard({ fill: 1, area: { plots: ['field'] } }),
    ];

    // when
    const { grid, plots } = pipeline(grassMap(40, 20), steps, {
      random: mulberry32(1),
    });

    // then
    const [left, right] = [0, 20].map((x) =>
      rowsOf(grid).map((row) => row.slice(x, x + 20)),
    );
    expect(left?.join('')).toContain('V');
    expect(right?.join('')).toContain('V');
    expect(left).not.toEqual(right);
    expect(plots?.map(({ usedBy }) => usedBy)).toEqual([
      'plantVineyard',
      'plantVineyard',
    ]);
  });

  it('leaves a hole for what is in the way and shifts nothing', () => {
    // given
    const steps = [
      put({ x: 3, y: 1 }, Tile.Road),
      plantVineyard({ angle: 0, fill: 1 }),
    ];

    // when
    const { grid } = pipeline(grassMap(7, 5), steps, {
      random: mulberry32(1),
    });

    // then
    expect(rowsOf(grid)).toEqual([
      '.......',
      '.VV.VV.',
      '.......',
      '.VVVVV.',
      '.......',
    ]);
  });

  it('keeps 2 tiles clear straight in front of a door', () => {
    // given
    const steps = [
      put({ x: 3, y: 0 }, Tile.Door),
      plantVineyard({ angle: 0, fill: 1, clearance: 0 }),
    ];

    // when
    const { grid } = pipeline(grassMap(7, 5), steps, {
      random: mulberry32(1),
    });

    // then
    expect(rowsOf(grid)[1]).toBe('.VV.VV.');
    expect(rowsOf(grid)[3]).toBe('.VVVVV.');
  });

  it('is cleared from the verge of a later road, and nowhere else', () => {
    // given
    const field = plantVineyard();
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
        if (bare.get(x, y) !== Tile.Vine) {
          continue;
        }
        const near = isNearRoad(x, y);
        removed += near ? 1 : 0;
        expect(cleared.get(x, y)).toBe(near ? Tile.Grass : Tile.Vine);
      }
    }
    expect(removed).toBeGreaterThan(5);
  });

  it('plants a tile of its own', () => {
    // when
    const grid = vineyard(5, 5, { tile: 140 });

    // then
    expect(grid.get(1, 1)).toBe(140);
  });

  it.each([
    ['angle', { angle: Infinity }],
    ['bend', { bend: { min: -1, max: 5 } }],
    ['bend', { bend: { min: 0, max: 31 } }],
    ['bend', { bend: { min: 6, max: 5 } }],
    ['bend', { bend: { min: NaN, max: 5 } }],
    ['passage', { passage: 0 }],
    ['movement', { movement: 'euclidean' as 'chebyshev' }],
    ['crossPaths.spacing', { crossPaths: { spacing: { min: 0, max: 5 } } }],
    ['crossPaths.width', { crossPaths: { width: { min: 2, max: 1 } } }],
    ['headland', { headland: 0 }],
    ['fill', { fill: 1.1 }],
    ['tile', { tile: 256 }],
  ])('throws a RangeError for a bad %s', (name, options) => {
    // when
    const make = () => plantVineyard(options);

    // then
    expect(make).toThrow(RangeError);
    expect(make).toThrow(name);
  });

  it('throws a RangeError for an area larger than the map', () => {
    // given
    const made = plantVineyard({ area: { width: { min: 20, max: 20 } } });

    // when
    const run = () => pipeline(grassMap(10, 10), [made]);

    // then
    expect(run).toThrow(RangeError);
  });
});
