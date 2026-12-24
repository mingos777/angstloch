import { describe, expect, it } from 'vitest';
import type { Area } from '../core/area';
import type { Grid } from '../core/grid';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import { reserveTile } from '../pipeline/reserve-tile';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { layAvenues } from '../planting/lay-avenues';
import { layHedges } from '../planting/lay-hedges';
import { layRoads } from '../streams/lay-roads';
import type { Street } from '../rooms/street';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layStreets } from '../town/lay-streets';
import { layTownWall } from '../town/lay-town-wall';
import { placeBuildings } from '../town/place-buildings';
import { placeGraves } from './place-graves';
import type { PlaceGravesOptions } from './place-graves-options';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

const exactly = (value: number) => ({ min: value, max: value });

const grassMap = (width: number, height: number) =>
  emptyMap({ width, height, tile: Tile.Grass });

/** Every place of every row filled, and no trees. */
const FULL: PlaceGravesOptions = { fill: 1, unfinished: 0, trees: 0 };

/** Lays a tile on every tile of an area, reserved or not. */
const stamp = (area: Area, tile: Tile, reserve?: Reserve) =>
  step('stamp', {}, (state) => {
    for (let y = area.y; y < area.y + area.height; ++y) {
      for (let x = area.x; x < area.x + area.width; ++x) {
        stampTile(state, x, y, tile);
        if (reserve !== undefined) {
          reserveTile(state, x, y, reserve);
        }
      }
    }
    return {};
  });

/** A path across a map of 40 by 21, along the row `y`, not told of in any extra. */
const path = (y = 10) => stamp({ x: 0, y, width: 40, height: 1 }, Tile.Road);

/** Graves along that path, on a map without blocks. */
function alongPath(options: PlaceGravesOptions, seed = 1) {
  return pipeline(grassMap(40, 21), [path(), placeGraves(options)], {
    random: mulberry32(seed),
  });
}

/** Tells of a single block. */
const block = (area: Area) =>
  step<object, { blocks: Area[] }>('block', { adds: ['blocks'] }, () => ({
    blocks: [area],
  }));

/** Graves in a single block of 15 by 7 at 1, 1. */
function inBlock(options: PlaceGravesOptions, seed = 1) {
  return pipeline(
    grassMap(17, 9),
    [block({ x: 1, y: 1, width: 15, height: 7 }), placeGraves(options)],
    { random: mulberry32(seed) },
  );
}

/** A walled graveyard, with its gates shut. */
function churchyard(options: PlaceGravesOptions, seed = 1) {
  return pipeline(
    grassMap(80, 40),
    [
      layTownWall({ inset: 0 }),
      layStreets({ throughGates: false }),
      placeGraves(options),
    ],
    { random: mulberry32(seed) },
  );
}

const sorted = (values: Iterable<number>) =>
  [...new Set(values)].sort((a, b) => a - b);
const rowsOf = (graves: readonly Point[]) => sorted(graves.map(({ y }) => y));
const columnsOf = (graves: readonly Point[]) =>
  sorted(graves.map(({ x }) => x));

const beside = ({ x, y }: Point): Point[] => [
  { x: x + 1, y },
  { x: x - 1, y },
  { x, y: y + 1 },
  { x, y: y - 1 },
];

/** Where a tile stands, each spot as `x,y`. */
function listTiles(grid: Grid, tile: number): string[] {
  const found: string[] = [];
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      if (grid.get(x, y) === tile) {
        found.push([x, y].join());
      }
    }
  }
  return found;
}

/** The graves of a row of the map as text, `+` for a grave. */
const rowText = (grid: Grid, y: number) =>
  Array.from({ length: grid.width }, (_, x) =>
    grid.get(x, y) === Tile.Grave ? '+' : ' ',
  ).join('');

describe('placeGraves', () => {
  it('fills a block with a straight grid of single graves, in single rows', () => {
    // given
    const options = FULL;

    // when
    const { graves } = inBlock(options);

    // then
    expect(columnsOf(graves)).toEqual([1, 3, 5, 7, 9, 11, 13, 15]);
    expect(rowsOf(graves)).toEqual([1, 3, 5, 7]);
    expect(graves.length).toBe(8 * 4);
  });

  it('runs the rows along the longer side of a block', () => {
    // given
    const options = { ...FULL, gap: 1, passage: 2 };

    // when
    const { graves } = pipeline(
      grassMap(9, 17),
      [block({ x: 1, y: 1, width: 7, height: 15 }), placeGraves(options)],
      { random: mulberry32(1) },
    );

    // then
    expect(columnsOf(graves)).toEqual([1, 4, 7]);
    expect(rowsOf(graves)).toEqual([1, 3, 5, 7, 9, 11, 13, 15]);
  });

  it('takes the gap and the passage from the options, and centers the grid', () => {
    // given
    const options = { ...FULL, gap: 2, passage: 3 };

    // when
    const { graves } = inBlock(options);

    // then
    expect(columnsOf(graves)).toEqual([2, 5, 8, 11, 14]);
    expect(rowsOf(graves)).toEqual([2, 6]);
  });

  it('stands the rows in pairs by the chance double', () => {
    // given
    const single = [1, 3, 5, 7];
    const paired = [1, 2, 4, 5, 7];
    const rowsWith = (double: number) =>
      SEEDS.map((seed) => rowsOf(inBlock({ ...FULL, double }, seed).graves));

    // when
    const [never, sometimes, always] = [
      rowsWith(0),
      rowsWith(0.5),
      rowsWith(1),
    ];

    // then
    expect(new Set(never.map(String))).toEqual(new Set([String(single)]));
    expect(new Set(sometimes.map(String))).toEqual(
      new Set([String(single), String(paired)]),
    );
    expect(new Set(always.map(String))).toEqual(new Set([String(paired)]));
  });

  it('lays family plots of 2 or 3, with the graves after them back in line', () => {
    for (const seed of SEEDS) {
      // given
      const options = { ...FULL, family: 0.5 };

      // when
      const { grid } = alongPath({ ...options, rows: exactly(1) }, seed);

      // then
      const row = rowText(grid, 9);
      const runs = [...row.matchAll(/\++/g)];
      const lengths = new Set(runs.map(([run]) => run.length));
      expect(lengths).toEqual(new Set([1, 2, 3]));
      expect(new Set(runs.map(({ index }) => index % 2)).size).toBe(1);
    }
  });

  it('moves graves a tile along their row only by the irregularity', () => {
    for (const seed of SEEDS) {
      // given
      const options = { ...FULL, irregularity: 0.5 };

      // when
      const { graves } = inBlock(options, seed);

      // then
      expect(rowsOf(graves)).toEqual([1, 3, 5, 7]);
      expect(graves.length).toBe(8 * 4);
      expect(new Set(graves.map(({ x, y }) => [x, y].join())).size).toBe(8 * 4);
      expect(graves.some(({ x }) => x % 2 === 0)).toBe(true);
    }
  });

  it('leaves one end of a block empty by the chance unfinished', () => {
    // given
    const options = { ...FULL, unfinished: 1 };

    // when
    const found = SEEDS.map((seed) => columnsOf(inBlock(options, seed).graves));

    // then
    const full = [1, 3, 5, 7, 9, 11, 13, 15];
    for (const columns of found) {
      expect(columns.length).toBeGreaterThanOrEqual(3);
      expect(columns.length).toBeLessThan(full.length);
      const atStart = full.slice(0, columns.length).join() === columns.join();
      const atEnd = full.slice(-columns.length).join() === columns.join();
      expect(atStart || atEnd).toBe(true);
    }
    expect(found.some(([first]) => first === 1)).toBe(true);
    expect(found.some(([first]) => first !== 1)).toBe(true);
  });

  it('gives each section of a hedged block a grid, clear of the hedge', () => {
    for (const seed of SEEDS) {
      // given
      const options = FULL;

      // when
      const { graves, hedges } = pipeline(
        grassMap(80, 40),
        [
          layStreets(),
          layHedges({ around: 1, split: 1, tile: 130 }),
          placeGraves(options),
        ],
        { random: mulberry32(seed) },
      );

      // then
      const hedged = new Set(
        hedges.flatMap(({ tiles }) => tiles.map(({ x, y }) => [x, y].join())),
      );
      expect(graves.length).toBeGreaterThan(0);
      for (const { x, y } of graves) {
        for (let i = 0; i < 9; ++i) {
          const near = [x - 1 + (i % 3), y - 1 + Math.floor(i / 3)];
          expect(hedged.has(near.join())).toBe(false);
        }
      }
    }
  });

  it('starts the grid behind the trees of an avenue', () => {
    for (const seed of SEEDS) {
      // given
      const options = FULL;

      // when
      const { grid, graves, streets } = pipeline(
        grassMap(80, 40),
        [layStreets(), layAvenues({ roads: 'main' }), placeGraves(options)],
        { random: mulberry32(seed) },
      );

      // then no grave right beside a main street, among its trees
      expect(graves.length).toBeGreaterThan(0);
      const along = streets
        .filter(({ rank }) => rank === 'main')
        .flatMap(({ area, orientation }) =>
          Array.from(
            { length: orientation === 'horizontal' ? area.width : area.height },
            (_, i): Point[] =>
              orientation === 'horizontal'
                ? [
                    { x: area.x + i, y: area.y - 1 },
                    { x: area.x + i, y: area.y + area.height },
                  ]
                : [
                    { x: area.x - 1, y: area.y + i },
                    { x: area.x + area.width, y: area.y + i },
                  ],
          ).flat(),
        );
      expect(along.filter(({ x, y }) => grid.get(x, y) === Tile.Grave)).toEqual(
        [],
      );
    }
  });

  it('follows the paths where there are no blocks, in line from row to row', () => {
    // given
    const options = { ...FULL, rows: exactly(3) };

    // when
    const { graves } = alongPath(options);

    // then
    expect(rowsOf(graves)).toEqual([5, 7, 9, 11, 13, 15]);
    const above = graves.filter(({ y }) => y < 10);
    expect(above.length).toBe(19 * 3);
    expect(columnsOf(above).length).toBe(19);
  });

  it('stands the rows along a path in pairs too', () => {
    // given
    const options = { ...FULL, rows: exactly(3), double: 1 };

    // when
    const { graves } = alongPath(options);

    // then
    expect(rowsOf(graves)).toEqual([6, 8, 9, 11, 12, 14]);
  });

  it('draws the rows of each side of a path on its own', () => {
    // given
    const options = { ...FULL, rows: { min: 0, max: 1 } };

    // when
    const found = SEEDS.map((seed) =>
      rowsOf(alongPath(options, seed).graves).join(),
    );

    // then
    expect(new Set(found)).toEqual(new Set(['', '9', '11', '9,11']));
  });

  it('keeps the graves of a row apart along a winding road, on both sides', () => {
    for (const seed of SEEDS) {
      // given
      const options = { ...FULL, rows: exactly(1) };

      // when
      const { graves, roads } = pipeline(
        grassMap(40, 40),
        [layRoads({ branches: exactly(0) }), placeGraves(options)],
        { random: mulberry32(seed) },
      );

      // then
      expect(roads.length).toBeGreaterThan(0);
      expect(graves.length).toBeGreaterThan(20);
      const spots = new Set(graves.map(({ x, y }) => [x, y].join()));
      const touching = graves.filter((grave) =>
        beside(grave).some(({ x, y }) => spots.has([x, y].join())),
      );
      // the rows of two sides may touch where the road ends
      expect(touching.length).toBeLessThanOrEqual(2);
    }
  });

  it('leaves places empty by fill', () => {
    // given
    const count = (fill: number) =>
      SEEDS.reduce(
        (sum, seed) => sum + alongPath({ fill }, seed).graves.length,
        0,
      );

    // when
    const [all, half, none] = [count(1), count(0.5), count(0)];

    // then
    expect(none).toBe(0);
    expect(half / all).toBeGreaterThan(0.4);
    expect(half / all).toBeLessThan(0.6);
  });

  it('puts a path or a passage beside every grave and tree, in pairs of rows too', () => {
    for (const seed of SEEDS) {
      // given
      const options = { ...FULL, double: 1, fill: 0.5, trees: 1 };

      // when
      const { grid } = churchyard(options, seed);
      const graves = [Tile.Grave, Tile.Tree].flatMap((tile) =>
        listTiles(grid, tile).map((spot): Point => {
          const [x = 0, y = 0] = spot.split(',').map(Number);
          return { x, y };
        }),
      );

      // then
      expect(graves.length).toBeGreaterThan(0);
      const shut = graves.filter((grave) =>
        beside(grave).every(({ x, y }) => {
          const tile = grid.get(x, y);
          return tile !== Tile.Road && tile !== Tile.Grass;
        }),
      );
      expect(shut).toEqual([]);
    }
  });

  it('keeps the clearance to walls and to shut gates', () => {
    for (const seed of SEEDS) {
      // given
      const options = { ...FULL, clearance: 2 };

      // when
      const { graves } = churchyard(options, seed);

      // then
      expect(
        graves.every(({ x, y }) => x > 2 && y > 2 && x < 77 && y < 37),
      ).toBe(true);
    }
  });

  it('keeps the clearance to the edge of the map, trees included', () => {
    for (const clearance of [0, 1, 2]) {
      // given
      const options = { ...FULL, clearance, fill: 0.5, trees: 1 };

      // when
      const maps = [
        pipeline(grassMap(80, 40), [layStreets(), placeGraves(options)], {
          random: mulberry32(1),
        }).grid,
        alongPath({ ...options, rows: exactly(9) }).grid,
      ];

      // then
      for (const grid of maps) {
        const gaps = [Tile.Grave, Tile.Tree]
          .flatMap((tile) => listTiles(grid, tile))
          .map((spot) => {
            const [x = 0, y = 0] = spot.split(',').map(Number);
            return Math.min(x, y, grid.width - 1 - x, grid.height - 1 - y);
          });
        expect(Math.min(...gaps)).toBe(clearance);
      }
    }
  });

  it('keeps clear of the front of doors with a clearance of 0', () => {
    for (const seed of SEEDS) {
      // given
      const options = { ...FULL, clearance: 0 };

      // when
      const { grid, roomGroups } = pipeline(
        grassMap(80, 40),
        [
          layStreets(),
          placeBuildings({ setbackChance: 0.5, backDoors: 1 }),
          placeGraves(options),
        ],
        { random: mulberry32(seed) },
      );

      // then
      const doors = roomGroups.flatMap((group) =>
        group.kind === 'building' ? group.doors : [],
      );
      expect(doors.length).toBeGreaterThan(0);
      for (const { x, y } of doors.flatMap(beside)) {
        expect(grid.get(x, y)).not.toBe(Tile.Grave);
      }
    }
  });

  it('keeps out of the openings of hedges, and from in front of them', () => {
    for (const seed of SEEDS) {
      // given
      const options = { ...FULL, clearance: 0 };

      // when
      const { grid, hedges } = pipeline(
        grassMap(80, 40),
        [
          layStreets(),
          layAvenues({ setback: 1 }),
          layHedges({ around: 1, split: 1, tile: 130 }),
          placeGraves(options),
        ],
        { random: mulberry32(seed) },
      );

      // then
      const openings = hedges.flatMap(({ openings, splitOpening }) =>
        splitOpening ? [...openings, splitOpening] : openings,
      );
      expect(openings.length).toBeGreaterThan(0);
      for (const { x, y, width, height } of openings) {
        for (let i = 0; i < width * height; ++i) {
          const tile = { x: x + (i % width), y: y + Math.floor(i / width) };
          for (const near of [tile, ...beside(tile)]) {
            expect(grid.get(near.x, near.y)).not.toBe(Tile.Grave);
          }
        }
      }
    }
  });

  it('leaves a hole for a tree and shifts nothing', () => {
    // given
    const tree = stamp({ x: 5, y: 3, width: 1, height: 1 }, Tile.Tree);
    const ground = block({ x: 1, y: 1, width: 15, height: 7 });

    // when
    const { grid, graves } = pipeline(
      grassMap(17, 9),
      [ground, tree, placeGraves(FULL)],
      { random: mulberry32(1) },
    );

    // then
    expect(grid.get(5, 3)).toBe(Tile.Tree);
    expect(graves).toEqual(
      inBlock(FULL).graves.filter(({ x, y }) => x !== 5 || y !== 3),
    );
  });

  it('goes round a building along a path', () => {
    // given
    const building = stamp(
      { x: 10, y: 6, width: 21, height: 4 },
      Tile.Wall,
      Reserve.Solid,
    );

    // when
    const { graves } = pipeline(
      grassMap(40, 21),
      [path(), building, placeGraves({ ...FULL, clearance: 0 })],
      { random: mulberry32(1) },
    );

    // then the ground behind the middle of it is too far from the path
    expect(graves.some(({ x, y }) => y < 6 && x >= 16 && x <= 24)).toBe(false);
    expect(graves.some(({ x, y }) => y === 9 && x < 10)).toBe(true);
  });

  it('plants trees on the places left empty, and never moves a grave', () => {
    for (const seed of SEEDS) {
      // given
      const options = { ...FULL, fill: 0.5, unfinished: 1 };

      // when
      const bare = inBlock(options, seed);
      const planted = inBlock({ ...options, trees: 1 }, seed);

      // then
      expect(planted.graves).toEqual(bare.graves);
      const graves = listTiles(bare.grid, Tile.Grave);
      const trees = listTiles(planted.grid, Tile.Tree);
      expect(listTiles(bare.grid, Tile.Tree)).toEqual([]);
      // the two fill the grid between them, the empty end included
      expect([...graves, ...trees].sort()).toEqual(
        listTiles(inBlock(FULL).grid, Tile.Grave).sort(),
      );
    }
  });

  it('plants a tree tile of its own', () => {
    // given
    const options = { fill: 0.5, trees: 1, treeTile: 131 };

    // when
    const { grid } = alongPath(options);

    // then
    expect(listTiles(grid, 131).length).toBeGreaterThan(0);
    expect(listTiles(grid, Tile.Tree)).toEqual([]);
  });

  it('lists every grave, after those of the steps before it', () => {
    // given
    const first = { x: 0, y: 0 };
    const earlier = step<object, { graves: Point[] }>(
      'earlier',
      { adds: ['graves'] },
      () => ({ graves: [first] }),
    );

    // when
    const { grid, graves } = pipeline(
      grassMap(40, 21),
      [path(), earlier, placeGraves()],
      { random: mulberry32(1) },
    );

    // then
    expect(graves[0]).toEqual(first);
    const own = graves.slice(1);
    expect(own.every(({ x, y }) => grid.get(x, y) === Tile.Grave)).toBe(true);
    expect(own.length).toBe(grid.toString().split('†').length - 1);
  });

  it('places a tile of its own', () => {
    // given
    const options = { tile: 130 };

    // when
    const { grid, graves } = alongPath(options);

    // then
    expect(graves.length).toBeGreaterThan(0);
    for (const { x, y } of graves) {
      expect(grid.get(x, y)).toBe(130);
    }
  });

  it('keeps to its area, which shifts no row', () => {
    // given
    const area = {
      width: exactly(6),
      height: exactly(4),
      x: { min: 4, max: 4, anchor: 'left' as const },
      y: { min: 2, max: 2, anchor: 'top' as const },
    };

    // when
    const { graves } = inBlock({ ...FULL, area });

    // then
    expect(columnsOf(graves)).toEqual([5, 7, 9]);
    expect(rowsOf(graves)).toEqual([3, 5]);
  });

  it('leaves a block with no open ground alone', () => {
    // given
    const wall = stamp({ x: 0, y: 0, width: 17, height: 9 }, Tile.Wall);

    // when
    const { graves } = pipeline(
      grassMap(17, 9),
      [wall, block({ x: 1, y: 1, width: 15, height: 7 }), placeGraves()],
      { random: mulberry32(1) },
    );

    // then
    expect(graves).toEqual([]);
  });

  it('places none on a map without paths', () => {
    // given
    const map = grassMap(20, 20);

    // when
    const { graves } = pipeline(map, [placeGraves()], {
      random: mulberry32(1),
    });

    // then
    expect(graves).toEqual([]);
  });

  it('draws the rows of the two sides of a street once along all of it', () => {
    // given
    const street: Street = {
      rank: 'main',
      orientation: 'horizontal',
      width: 1,
      area: { x: 0, y: 10, width: 40, height: 1 },
    };
    const told = step<object, { streets: Street[] }>(
      'told',
      { adds: ['streets'] },
      () => ({ streets: [street] }),
    );
    // a wall that cuts the ground above the street in two
    const wall = stamp(
      { x: 20, y: 0, width: 1, height: 10 },
      Tile.Wall,
      Reserve.Solid,
    );

    // when
    const lopsided = SEEDS.filter((seed) => {
      const { graves } = pipeline(
        grassMap(40, 21),
        [
          path(),
          wall,
          told,
          placeGraves({ ...FULL, rows: { min: 0, max: 1 } }),
        ],
        { random: mulberry32(seed) },
      );
      const above = graves.filter(({ y }) => y < 10);
      return above.some(({ x }) => x < 20) !== above.some(({ x }) => x > 20);
    });

    // then
    expect(lopsided).toEqual([]);
  });

  it.each<PlaceGravesOptions>([
    { gap: 0 },
    { passage: 0 },
    { double: 2 },
    { family: -0.1 },
    { irregularity: 1.1 },
    { fill: 1.5 },
    { unfinished: 2 },
    { rows: { min: -1, max: 1 } },
    { clearance: -1 },
    { trees: -0.1 },
    { treeTile: 256 },
    { tile: 256 },
  ])('throws a RangeError at once for a bad option: %j', (options) => {
    // given
    const make = () => placeGraves(options);

    // when
    const attempt = expect(make);

    // then
    attempt.toThrow(RangeError);
  });

  it('throws a RangeError for an area larger than the map', () => {
    // given
    const options = { area: { width: exactly(41) } };

    // when
    const run = () => alongPath(options);

    // then
    expect(run).toThrow(RangeError);
  });
});
