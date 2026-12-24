import { describe, expect, it } from 'vitest';
import { Grid } from '../core/grid';
import { Tile } from '../core/tile';
import type { TileValue } from '../core/tile-value';
import { emptyMap } from '../pipeline/empty-map';
import { labelPieces } from '../pipeline/label-pieces';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import { reserveTile } from '../pipeline/reserve-tile';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { plantTrees } from '../forest/plant-trees';
import type { Road } from '../roads/road';
import type { Street } from '../rooms/street';
import { layRoads } from '../streams/lay-roads';
import { layStreams } from '../streams/lay-streams';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layStreets } from '../town/lay-streets';
import { layTownWall } from '../town/lay-town-wall';
import { placeBuildings } from '../town/place-buildings';
import { placeSquares } from '../town/place-squares';
import { layAvenues } from './lay-avenues';
import type { LayAvenuesOptions } from './lay-avenues-options';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

/** A tile no other step lays, so that the trees of an avenue can be told apart. */
const TREE = 130;

const EVEN = { min: 3, max: 3 };

const grassMap = (width = 80, height = 40) =>
  emptyMap({ width, height, tile: Tile.Grass });

/** A horizontal street across the map from `y`, `width` tiles wide. */
const street = (y: number, width: number, rank: Street['rank'] = 'main') =>
  step<Partial<{ streets: Street[] }>, { streets: Street[] }>(
    'street',
    { adds: ['streets'] },
    (state) => {
      const area = { x: 0, y, width: state.grid.width, height: width };
      paint(state, area);
      return {
        streets: [
          ...(state.streets ?? []),
          { rank, orientation: 'horizontal', width, area },
        ],
      };
    },
  );

function paint(
  state: Parameters<typeof stampTile>[0],
  area: { x: number; y: number; width: number; height: number },
) {
  for (let y = area.y; y < area.y + area.height; ++y) {
    for (let x = area.x; x < area.x + area.width; ++x) {
      stampTile(state, x, y, Tile.Road);
    }
  }
}

/** The tiles of the avenue trees, in rows from the top. */
function treesOf(grid: Grid, tile: TileValue = TREE): [number, number][] {
  const found: [number, number][] = [];
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      if ((grid.get(x, y) as TileValue) === tile) {
        found.push([x, y]);
      }
    }
  }
  return found;
}

/** An avenue along one straight street, 3 wide, on rows 4 to 6 of a map of 14 by 11. */
function alongStreet(options: LayAvenuesOptions = {}, width = 3, seed = 1) {
  return pipeline(
    grassMap(14, 11),
    [street(4, width), layAvenues({ tile: TREE, spacing: EVEN, ...options })],
    { random: mulberry32(seed) },
  );
}

/** How many pieces the road tiles and bridges make, joined along edges. */
function roadPieces(grid: Grid): number {
  const roads = new Grid(grid.width, grid.height);
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      const tile = grid.get(x, y);
      if (tile === Tile.Road || tile === Tile.Bridge) {
        roads.set(x, y, Tile.Floor);
      }
    }
  }
  return new Set([...labelPieces(roads)].filter((piece) => piece >= 0)).size;
}

describe('layAvenues', () => {
  it('plants pairs of trees on the verge, evenly spaced and centered', () => {
    // given
    const options = {};

    // when
    const { grid } = alongStreet(options);

    // then
    expect(treesOf(grid)).toEqual(
      [3, 7].flatMap((y) => [0, 4, 8, 12].map((x) => [x, y])),
    );
  });

  it('plants on the outer tiles of the road with on road', () => {
    // given
    const options = { on: 'road' } as const;

    // when
    const { grid } = alongStreet(options);

    // then
    expect(treesOf(grid)).toEqual(
      [4, 6].flatMap((y) => [0, 4, 8, 12].map((x) => [x, y])),
    );
  });

  it('keeps setback tiles of ground between the road and the trees', () => {
    // given
    const options = { setback: 2 };

    // when
    const { grid } = alongStreet(options);

    // then
    expect(new Set(treesOf(grid).map(([, y]) => y))).toEqual(new Set([1, 9]));
  });

  it('plants an unbroken row with a spacing of 0', () => {
    // given
    const options = { spacing: { min: 0, max: 0 } };

    // when
    const { grid } = alongStreet(options);

    // then
    expect(treesOf(grid)).toHaveLength(2 * 14);
  });

  it('plants along a single side of each road with sides one, either side', () => {
    // given
    const options = { sides: 'one' } as const;

    // when
    const rows = SEEDS.map(
      (seed) =>
        new Set(treesOf(alongStreet(options, 3, seed).grid).map(([, y]) => y)),
    );

    // then
    expect(rows.every((row) => row.size === 1)).toBe(true);
    expect(new Set(rows.flatMap((row) => [...row]))).toEqual(new Set([3, 7]));
  });

  it.each([
    [2, 'both', 0],
    [2, 'one', 4],
    [1, 'one', 0],
  ] as const)(
    'on a road %i wide with sides %s plants %i trees on the road',
    (width, sides, count) => {
      // given
      const options = { on: 'road', sides } as const;

      // when
      const { grid } = alongStreet(options, width);

      // then
      expect(treesOf(grid)).toHaveLength(count);
    },
  );

  it('plants nothing with a chance of 0', () => {
    // given
    const options = { chance: 0 };

    // when
    const { grid } = alongStreet(options);

    // then
    expect(treesOf(grid)).toEqual([]);
  });

  it.each([
    ['main', [3, 7]],
    ['all', [3, 7, 12, 14]],
  ] as const)('with roads %s plants on the rows %j', (roads, rows) => {
    // given
    const options = { roads, tile: TREE };

    // when
    const { grid } = pipeline(
      grassMap(14, 18),
      [street(4, 3), street(13, 1, 'lane'), layAvenues(options)],
      { random: mulberry32(1) },
    );

    // then
    expect([...new Set(treesOf(grid).map(([, y]) => y))]).toEqual(rows);
  });

  it.each([1, 6])(
    'plants nothing outside the gates of a wall with an inset of %i',
    (inset) => {
      for (const seed of SEEDS) {
        // given
        const random = mulberry32(seed);

        // when
        const { grid, townWalls } = pipeline(
          grassMap(),
          [layTownWall({ inset }), layStreets(), layAvenues({ tile: TREE })],
          { random },
        );

        // then
        const trees = treesOf(grid);
        const inside = townWalls[0]?.interior;
        expect(trees.length).toBeGreaterThan(0);
        expect(
          trees.filter(
            ([x, y]) =>
              !inside ||
              x < inside.x ||
              y < inside.y ||
              x >= inside.x + inside.width ||
              y >= inside.y + inside.height,
          ),
        ).toEqual([]);
      }
    },
  );

  it('counts the roads of layRoads as lanes', () => {
    // given
    const steps = (roads: 'main' | 'all') => [
      layRoads(),
      layAvenues({ roads, tile: TREE }),
    ];

    // when
    const main = pipeline(grassMap(), steps('main'), {
      random: mulberry32(1),
    });
    const all = pipeline(grassMap(), steps('all'), { random: mulberry32(1) });

    // then
    expect(treesOf(main.grid)).toEqual([]);
    expect(treesOf(all.grid).length).toBeGreaterThan(10);
  });

  it('reports the trees of each road, appended to those before', () => {
    // given
    const again = layAvenues({ tile: TREE, setback: 1, spacing: EVEN });

    // when
    const { grid, avenues, streets } = pipeline(
      grassMap(14, 11),
      [
        street(4, 3),
        layAvenues({ tile: TREE, spacing: EVEN, on: 'road' }),
        again,
      ],
      { random: mulberry32(1) },
    );

    // then
    expect(avenues.map(({ on, setback }) => [on, setback])).toEqual([
      ['road', 0],
      ['verge', 1],
    ]);
    expect(avenues.every(({ road }) => road === streets[0])).toBe(true);
    const reported = avenues.flatMap(({ trees }) =>
      trees.map(({ x, y }) => String([x, y])),
    );
    expect(reported.sort()).toEqual(treesOf(grid).map(String).sort());
  });

  it('plants nothing on a map with no roads', () => {
    // given
    const steps = [layAvenues({ tile: TREE })];

    // when
    const { grid } = pipeline(grassMap(), steps, { random: mulberry32(1) });

    // then
    expect(treesOf(grid)).toEqual([]);
  });

  it('follows both sides of a winding road, right beside it', () => {
    for (const seed of SEEDS) {
      // given
      const steps = [layRoads(), layAvenues({ tile: TREE })];

      // when
      const { grid } = pipeline(grassMap(), steps, {
        random: mulberry32(seed),
      });

      // then
      const trees = treesOf(grid);
      expect(trees.length).toBeGreaterThan(10);
      for (const [x, y] of trees) {
        const beside = [
          grid.get(x + 1, y),
          grid.get(x - 1, y),
          grid.get(x, y + 1),
          grid.get(x, y - 1),
        ];
        expect(beside).toContain(Tile.Road);
      }
    }
  });

  it('never cuts a road, nor plants two trees side by side, on the road', () => {
    for (const seed of SEEDS) {
      // given
      const options = { on: 'road', tile: TREE } as const;
      const base = [placeSquares(), layStreets()] as const;
      const country = [layStreams(), layRoads()] as const;

      // when
      const town = (after: LayAvenuesOptions) =>
        pipeline(grassMap(), [...base, layAvenues(after)], {
          random: mulberry32(seed),
        }).grid;
      const forest = (after: LayAvenuesOptions) =>
        pipeline(grassMap(), [...country, layAvenues(after)], {
          random: mulberry32(seed),
        }).grid;

      // then
      for (const build of [town, forest]) {
        const grid = build(options);
        const trees = new Set(treesOf(grid).map(String));
        expect(trees.size).toBeGreaterThan(0);
        expect(roadPieces(grid)).toBe(
          roadPieces(build({ ...options, chance: 0 })),
        );
        for (const [x, y] of treesOf(grid)) {
          expect(trees.has(String([x + 1, y]))).toBe(false);
          expect(trees.has(String([x, y + 1]))).toBe(false);
          expect(trees.has(String([x + 1, y + 1]))).toBe(false);
          expect(trees.has(String([x - 1, y + 1]))).toBe(false);
        }
      }
    }
  });

  it('never cuts a road with an unbroken row on it', () => {
    for (const seed of SEEDS) {
      // given
      const options = {
        on: 'road',
        tile: TREE,
        spacing: { min: 0, max: 0 },
      } as const;
      const build = (chance: number) =>
        pipeline(
          grassMap(),
          [layStreets(), layAvenues({ ...options, chance })],
          {
            random: mulberry32(seed),
          },
        ).grid;

      // when
      const grid = build(1);

      // then
      expect(roadPieces(grid)).toBe(roadPieces(build(0)));
    }
  });

  it('keeps the mouth of a side street open', () => {
    // given
    const side = step('side', {}, (state) => {
      paint(state, { x: 4, y: 7, width: 1, height: 4 });
      return {};
    });

    // when
    const { grid } = pipeline(
      grassMap(14, 11),
      [
        street(4, 3),
        side,
        layAvenues({ on: 'road', tile: TREE, spacing: EVEN }),
      ],
      { random: mulberry32(1) },
    );

    // then
    expect(grid.get(4, 4)).toBe(TREE);
    expect(grid.get(4, 6)).toBe(Tile.Road);
  });

  it.each(['verge', 'road'] as const)(
    'keeps clear of the doors and gates of a town on the %s',
    (on) => {
      for (const seed of SEEDS) {
        // given
        const options = { on, tile: TREE, spacing: { min: 0, max: 0 } };

        // when
        const { grid, roomGroups, townWalls } = pipeline(
          grassMap(),
          [
            layTownWall(),
            layStreets(),
            placeBuildings({ setbackChance: 0.5 }),
            layAvenues(options),
          ],
          { random: mulberry32(seed) },
        );

        // then
        const trees = new Set(treesOf(grid).map(String));
        expect(trees.size).toBeGreaterThan(0);
        const openings = [
          ...roomGroups.flatMap((group) =>
            group.kind === 'building' ? group.doors : [],
          ),
          ...townWalls.flatMap(({ gates }) =>
            gates.flatMap(({ area }) =>
              Array.from({ length: area.width * area.height }, (_, i) => ({
                x: area.x + (i % area.width),
                y: area.y + Math.floor(i / area.width),
              })),
            ),
          ),
        ];
        for (const { x, y } of openings) {
          for (const [dx, dy] of [
            [0, 1],
            [1, 0],
            [0, -1],
            [-1, 0],
          ] as const) {
            expect(trees.has(String([x + dx, y + dy]))).toBe(false);
            if (grid.get(x + dx, y + dy) !== Tile.Wall) {
              expect(trees.has(String([x + 2 * dx, y + 2 * dy]))).toBe(false);
            }
          }
        }
      }
    },
  );

  it.each(['verge', 'road'] as const)(
    'plants on no reserved tile of the %s',
    (on) => {
      // given
      const reserve = step('reserve', {}, (state) => {
        for (let y = 0; y < state.grid.height; ++y) {
          for (let x = 0; x < 7; ++x) {
            reserveTile(state, x, y, Reserve.Solid);
          }
        }
        return {};
      });

      // when
      const { grid } = pipeline(
        grassMap(14, 11),
        [street(4, 3), reserve, layAvenues({ on, tile: TREE, spacing: EVEN })],
        { random: mulberry32(1) },
      );

      // then
      expect([...new Set(treesOf(grid).map(([x]) => x))]).toEqual([8, 12]);
    },
  );

  it('plants over ground cover, and its trees are none', () => {
    // given
    const woods = plantTrees({ density: { min: 1, max: 1 } });

    // when
    const { grid, prunable } = pipeline(
      grassMap(14, 11),
      [woods, street(4, 3), layAvenues({ tile: TREE, spacing: EVEN })],
      { random: mulberry32(1) },
    );

    // then
    const trees = treesOf(grid);
    expect(trees).toHaveLength(8);
    expect(trees.every(([x, y]) => prunable[y * 14 + x] === 0)).toBe(true);
  });

  it('plants Tile.Tree by default', () => {
    // given
    const steps = [street(4, 3), layAvenues()] as const;

    // when
    const { grid } = pipeline(grassMap(14, 11), [...steps], {
      random: mulberry32(1),
    });

    // then
    expect(treesOf(grid, Tile.Tree).length).toBeGreaterThan(0);
  });

  it('handles a road that is a single tile', () => {
    // given
    const dot = step<object, { roads: Road[] }>(
      'dot',
      { adds: ['roads'] },
      (state) => {
        stampTile(state, 5, 5, Tile.Road);
        return {
          roads: [{ kind: 'road', width: 1, points: [{ x: 5, y: 5 }] }],
        };
      },
    );

    // when
    const { grid } = pipeline(grassMap(11, 11), [dot, layAvenues()], {
      random: mulberry32(1),
    });

    // then
    expect(treesOf(grid, Tile.Tree)).toEqual([]);
  });

  it.each([
    ['spacing', { spacing: { min: -1, max: 2 } }],
    ['sides', { sides: 'left' }],
    ['roads', { roads: 'lanes' }],
    ['chance', { chance: 2 }],
    ['on', { on: 'grass' }],
    ['setback', { setback: -1 }],
    ['setback', { setback: 251 }],
    ['tile', { tile: 256 }],
  ])('throws a RangeError for a bad %s', (name, options) => {
    // given
    const make = () => layAvenues(options as LayAvenuesOptions);

    // when / then
    expect(make).toThrow(RangeError);
    expect(make).toThrow(name);
  });
});
