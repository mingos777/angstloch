import { describe, expect, it } from 'vitest';
import type { Area } from '../core/area';
import type { Grid } from '../core/grid';
import { Tile } from '../core/tile';
import type { TileValue } from '../core/tile-value';
import { plantTrees } from '../forest/plant-trees';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import { reserveTile } from '../pipeline/reserve-tile';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import type { Street } from '../rooms/street';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layStreets } from '../town/lay-streets';
import { layTownWall } from '../town/lay-town-wall';
import { placeSquares } from '../town/place-squares';
import { layAvenues } from './lay-avenues';
import { layHedges } from './lay-hedges';
import type { LayHedgesOptions } from './lay-hedges-options';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

/** A tile no other step lays, so that a hedge can be told apart. */
const HEDGE = 130;

const ONE = { min: 1, max: 1 };

const grassMap = (width: number, height: number) =>
  emptyMap({ width, height, tile: Tile.Grass });

const tileAt = (grid: Grid, x: number, y: number): TileValue => grid.get(x, y);

const tilesOf = ({ x, y, width, height }: Area): [number, number][] =>
  Array.from({ length: width * height }, (_, i) => [
    x + (i % width),
    y + Math.floor(i / width),
  ]);

const holds = (area: Area, x: number, y: number) =>
  x >= area.x &&
  y >= area.y &&
  x < area.x + area.width &&
  y < area.y + area.height;

/** Blocks with road on every other tile. */
const streetsRound = (...blocks: Area[]) =>
  step<object, { blocks: Area[] }>('streets', { adds: ['blocks'] }, (state) => {
    for (let y = 0; y < state.grid.height; ++y) {
      for (let x = 0; x < state.grid.width; ++x) {
        if (!blocks.some((block) => holds(block, x, y))) {
          stampTile(state, x, y, Tile.Road);
        }
      }
    }
    return { blocks };
  });

const BLOCK: Area = { x: 1, y: 1, width: 12, height: 7 };

/** Hedges in a single block of 12 by 7 with a street all round it. */
function inBlock(options: LayHedgesOptions, seed = 1) {
  return pipeline(
    grassMap(14, 9),
    [streetsRound(BLOCK), layHedges({ tile: HEDGE, ...options })],
    { random: mulberry32(seed) },
  );
}

/** Hedges in a town with a square and, if `walled`, a wall at the edge. */
function inTown(seed: number, walled: boolean, options: LayHedgesOptions = {}) {
  return pipeline(
    grassMap(80, 40),
    [
      layTownWall({ inset: 0, sides: walled ? undefined : [] }),
      placeSquares(),
      layStreets(),
      layHedges({ tile: HEDGE, ...options }),
    ],
    { random: mulberry32(seed) },
  );
}

/** Every tile reached from `from` over anything but walls, hedges and the tiles of `shut`. */
function walk(
  grid: Grid,
  from: readonly [number, number][],
  diagonal: boolean,
  shut: readonly Area[] = [],
): Set<string> {
  const seen = new Set<string>();
  const queue: [number, number][] = [];
  const visit = (x: number, y: number) => {
    const tile = tileAt(grid, x, y);
    const key = String([x, y]);
    if (
      grid.inBounds(x, y) &&
      tile !== Tile.Wall &&
      tile !== HEDGE &&
      !seen.has(key) &&
      !shut.some((area) => holds(area, x, y))
    ) {
      seen.add(key);
      queue.push([x, y]);
    }
  };
  from.forEach(([x, y]) => {
    visit(x, y);
  });
  for (let next = queue.pop(); next; next = queue.pop()) {
    for (let dy = -1; dy <= 1; ++dy) {
      for (let dx = -1; dx <= 1; ++dx) {
        if (diagonal || dx === 0 || dy === 0) {
          visit(next[0] + dx, next[1] + dy);
        }
      }
    }
  }
  return seen;
}

describe('layHedges', () => {
  it('lays a hedge on the outermost tiles of a block, but for its openings', () => {
    for (const seed of SEEDS) {
      // given
      const options = { around: 1, split: 0 };

      // when
      const { grid, hedges } = inBlock(options, seed);

      // then
      const [hedge] = hedges;
      const inner = { x: 2, y: 2, width: 10, height: 5 };
      expect(hedge?.sections).toEqual([inner]);
      for (const [x, y] of tilesOf(BLOCK)) {
        const open =
          holds(inner, x, y) ||
          hedge?.openings.some((opening) => holds(opening, x, y));
        expect(tileAt(grid, x, y)).toBe(open ? Tile.Grass : HEDGE);
      }
    }
  });

  it('gives a hedge as many openings as openings, as wide as openingWidth, apart', () => {
    for (const seed of SEEDS) {
      // given
      const options = {
        around: 1,
        split: 0,
        openings: { min: 3, max: 3 },
        openingWidth: { min: 2, max: 2 },
      };

      // when
      const { hedges } = inBlock(options, seed);

      // then
      const openings = hedges[0]?.openings ?? [];
      expect(openings).toHaveLength(3);
      for (const opening of openings) {
        expect(opening.width * opening.height).toBe(2);
        const grown = {
          x: opening.x - 1,
          y: opening.y - 1,
          width: opening.width + 2,
          height: opening.height + 2,
        };
        const near = openings.filter((other) =>
          tilesOf(other).some(([x, y]) => holds(grown, x, y)),
        );
        expect(near).toEqual([opening]);
      }
    }
  });

  it('leaves out openings that find no room', () => {
    // given
    const options = { around: 1, split: 0, openings: { min: 90, max: 90 } };

    // when
    const { hedges } = inBlock(options);

    // then
    const count = hedges[0]?.openings.length ?? 0;
    expect(count).toBeGreaterThan(4);
    expect(count).toBeLessThan(20);
  });

  it('makes an opening narrower where there is no room for it', () => {
    // given
    const options = {
      around: 1,
      split: 0,
      openings: ONE,
      openingWidth: { min: 1, max: 99 },
    };

    // when
    const { hedges } = inBlock(options, 3);

    // then
    const [opening] = hedges[0]?.openings ?? [];
    expect(opening).toBeDefined();
    expect(
      Math.max(opening?.width ?? 0, opening?.height ?? 0),
    ).toBeLessThanOrEqual(10);
  });

  it('lays no hedge round a block with no room for an opening', () => {
    // given
    const options = {
      around: 1,
      split: 0,
      openingWidth: { min: 11, max: 11 },
    };

    // when
    const { grid, hedges } = inBlock(options);

    // then
    expect(hedges).toEqual([]);
    expect(tileAt(grid, 1, 1)).toBe(Tile.Grass);
  });

  it('lays no hedge round a block under 4 tiles deep', () => {
    // given
    const block = { x: 1, y: 1, width: 12, height: 3 };

    // when
    const { hedges } = pipeline(
      grassMap(14, 5),
      [streetsRound(block), layHedges({ around: 1, split: 0 })],
      { random: mulberry32(1) },
    );

    // then
    expect(hedges).toEqual([]);
  });

  it.each([0, 1])(
    'cuts a block into two sections with a hedge across its longer side, with around %i',
    (around) => {
      for (const seed of SEEDS) {
        // given
        const options = { around, split: 1, openingWidth: ONE };

        // when
        const { grid, hedges } = inBlock(options, seed);

        // then
        const [hedge] = hedges;
        const [first, second] = hedge?.sections ?? [];
        const opening = hedge?.splitOpening;
        expect(hedge?.around).toBe(around === 1);
        if (!first || !second || !opening) {
          throw new Error('no split');
        }
        expect(Math.min(first.width, second.width)).toBeGreaterThanOrEqual(3);
        expect(second.x).toBe(first.x + first.width + 1);
        for (let y = first.y; y < first.y + first.height; ++y) {
          expect(tileAt(grid, second.x - 1, y)).toBe(
            holds(opening, second.x - 1, y) ? Tile.Grass : HEDGE,
          );
        }
      }
    },
  );

  it('leaves a block too short to split whole', () => {
    // given
    const block = { x: 1, y: 1, width: 6, height: 6 };

    // when
    const { hedges } = pipeline(
      grassMap(8, 8),
      [streetsRound(block), layHedges({ around: 0, split: 1 })],
      { random: mulberry32(1) },
    );

    // then
    expect(hedges).toEqual([]);
  });

  it('lays nothing with chances of 0', () => {
    // given
    const options = { around: 0, split: 0 };

    // when
    const { grid, hedges } = inBlock(options);

    // then
    expect(hedges).toEqual([]);
    expect(tilesOf(BLOCK).every(([x, y]) => grid.get(x, y) === 3)).toBe(true);
  });

  it('lays no hedge along the edge of the map or a wall', () => {
    // given
    const block = { x: 0, y: 1, width: 12, height: 7 };
    const wall = step('wall', {}, (state) => {
      for (let x = 0; x < 14; ++x) {
        stampTile(state, x, 8, Tile.Wall);
      }
      return {};
    });

    // when
    const { hedges } = pipeline(
      grassMap(14, 9),
      [streetsRound(block), wall, layHedges({ around: 1, split: 0 })],
      { random: mulberry32(1) },
    );

    // then
    expect(hedges[0]?.sections).toEqual([{ x: 0, y: 2, width: 11, height: 6 }]);
  });

  it('shares one hedge between two blocks that touch', () => {
    // given
    const left = { x: 1, y: 1, width: 6, height: 7 };
    const right = { x: 7, y: 1, width: 6, height: 7 };

    // when
    const { grid } = pipeline(
      grassMap(14, 9),
      [
        streetsRound(left, right),
        layHedges({ around: 1, split: 0, tile: HEDGE }),
      ],
      { random: mulberry32(1) },
    );

    // then
    expect([3, 4, 5].map((y) => tileAt(grid, 6, y))).toEqual([
      HEDGE,
      HEDGE,
      HEDGE,
    ]);
    expect([3, 4, 5].map((y) => tileAt(grid, 7, y))).toEqual([3, 3, 3]);
  });

  it.each([false, true])(
    'cuts no ground off from the streets, in a town with a wall: %s',
    (walled) => {
      for (const seed of SEEDS) {
        // given
        const options = { around: 0.7, split: 0.7 };

        // when
        const { grid } = inTown(seed, walled, options);

        // then
        const all = tilesOf({ x: 0, y: 0, width: 80, height: 40 });
        const reached = walk(
          grid,
          all.filter(([x, y]) => grid.get(x, y) === Tile.Road),
          false,
        );
        const ground = all.filter(([x, y]) => grid.get(x, y) === Tile.Grass);
        expect(
          ground.filter((tile) => !reached.has(String(tile))),
          `seed ${String(seed)}`,
        ).toEqual([]);
      }
    },
  );

  it.each([false, true])(
    'leaves no way into a hedged block but its openings, in a town with a wall: %s',
    (walled) => {
      let checked = 0;
      for (const seed of SEEDS) {
        // given
        const options = { around: 1, split: 0.5 };

        // when
        const { grid, hedges } = inTown(seed, walled, options);

        // then
        for (const { around, sections, openings } of hedges) {
          if (!around) {
            continue;
          }
          const inside = walk(
            grid,
            sections.flatMap((section) => tilesOf(section)),
            true,
            openings,
          );
          const roads = [...inside].filter((key) => {
            const [x = 0, y = 0] = key.split(',').map(Number);
            return grid.get(x, y) === Tile.Road;
          });
          expect(roads, `seed ${String(seed)}`).toEqual([]);
          ++checked;
        }
      }
      expect(checked).toBeGreaterThan(50);
    },
  );

  it('opens every opening onto a street', () => {
    for (const seed of SEEDS) {
      // given
      const options = { around: 1 };

      // when
      const { grid, hedges } = inTown(seed, true, options);

      // then
      for (const [x, y] of hedges.flatMap(({ openings }) =>
        openings.flatMap(tilesOf),
      )) {
        expect(grid.get(x, y)).toBe(Tile.Grass);
        expect([
          grid.get(x + 1, y),
          grid.get(x - 1, y),
          grid.get(x, y + 1),
          grid.get(x, y - 1),
        ]).toContain(Tile.Road);
      }
    }
  });

  it('goes round reserved tiles and over ground cover, and is none itself', () => {
    // given
    const reserve = step('reserve', {}, (state) => {
      reserveTile(state, 1, 1, Reserve.Solid);
      return {};
    });

    // when
    const { grid, prunable } = pipeline(
      grassMap(14, 9),
      [
        plantTrees({ density: { min: 1, max: 1 } }),
        streetsRound(BLOCK),
        reserve,
        layHedges({ around: 1, split: 0, tile: HEDGE }),
      ],
      { random: mulberry32(1) },
    );

    // then
    expect(tileAt(grid, 1, 1)).toBe(Tile.Tree);
    expect(tileAt(grid, 1, 7)).toBe(HEDGE);
    expect(prunable[7 * 14 + 1]).toBe(0);
  });

  it('leaves the tile in front of a door open', () => {
    // given
    const door = step('door', {}, (state) => {
      stampTile(state, 5, 0, Tile.Door);
      return {};
    });

    // when
    const { grid } = pipeline(
      grassMap(14, 9),
      [
        streetsRound(BLOCK),
        door,
        layHedges({ around: 1, split: 0, openings: ONE, tile: HEDGE }),
      ],
      { random: mulberry32(2) },
    );

    // then
    expect(tileAt(grid, 5, 1)).toBe(Tile.Grass);
  });

  it('reports the tiles of its hedges', () => {
    // given
    const options = { around: 1, split: 1 };

    // when
    const { grid, hedges } = inBlock(options);

    // then
    const reported = (hedges[0]?.tiles ?? []).map(({ x, y }) => String([x, y]));
    const laid = tilesOf(BLOCK).filter(
      ([x, y]) => tileAt(grid, x, y) === HEDGE,
    );
    expect(reported.sort()).toEqual(laid.map(String).sort());
  });

  it('appends its hedges to those of the steps before it', () => {
    // given
    const steps = [
      streetsRound(BLOCK),
      layHedges({ around: 1, split: 0 }),
      layHedges({ around: 0, split: 1 }),
    ] as const;

    // when
    const { hedges } = pipeline(grassMap(14, 9), [...steps], {
      random: mulberry32(1),
    });

    // then
    expect(hedges.map(({ around }) => around)).toEqual([true, false]);
  });

  it.each(['verge', 'road'] as const)(
    'keeps the trees of a later avenue on the %s out of its openings',
    (on) => {
      for (const seed of SEEDS) {
        // given
        const avenue = layAvenues({ on, spacing: { min: 0, max: 0 } });

        // when
        const { grid, hedges } = pipeline(
          grassMap(80, 40),
          [layStreets(), layHedges({ around: 1, tile: HEDGE }), avenue],
          { random: mulberry32(seed) },
        );

        // then
        for (const [x, y] of hedges.flatMap(({ openings }) =>
          openings.flatMap(tilesOf),
        )) {
          expect(
            [
              grid.get(x, y),
              grid.get(x + 1, y),
              grid.get(x - 1, y),
              grid.get(x, y + 1),
              grid.get(x, y - 1),
            ].includes(Tile.Tree),
          ).toBe(false);
        }
      }
    },
  );

  describe('beside avenues', () => {
    /** A block of 12 by 9 between two streets, with an avenue along each. */
    function betweenStreets(setback: number, options: LayHedgesOptions) {
      const block = { x: 0, y: 1, width: 13, height: 9 };
      const streets = step<object, { streets: Street[]; blocks: Area[] }>(
        'streets',
        { adds: ['streets', 'blocks'] },
        (state) => {
          const areas = [0, 10].map((y) => ({ x: 0, y, width: 13, height: 1 }));
          for (const [x, y] of areas.flatMap(tilesOf)) {
            stampTile(state, x, y, Tile.Road);
          }
          return {
            blocks: [block],
            streets: areas.map((area) => ({
              rank: 'main',
              orientation: 'horizontal',
              width: 1,
              area,
            })),
          };
        },
      );
      return pipeline(
        grassMap(13, 11),
        [
          streets,
          layAvenues({ setback, spacing: { min: 3, max: 3 } }),
          layHedges({ around: 1, split: 0, tile: HEDGE, ...options }),
        ],
        { random: mulberry32(1) },
      );
    }

    /** The rows that hold a hedge. */
    const hedgeRows = (grid: Grid) =>
      Array.from({ length: grid.height }, (_, y) => y).filter((y) =>
        Array.from({ length: grid.width }, (_, x) => x).some(
          (x) => tileAt(grid, x, y) === HEDGE,
        ),
      );

    it.each([
      [0, 2, 8],
      [1, 3, 7],
    ])(
      'lays the hedge a tile behind the trees by default, with a setback of %i',
      (setback, top, bottom) => {
        // given
        const options = {};

        // when
        const { grid, hedges } = betweenStreets(setback, options);

        // then
        expect(hedgeRows(grid)).toEqual([top, bottom]);
        expect(hedges[0]?.sections).toEqual([
          { x: 0, y: top + 1, width: 13, height: bottom - top - 1 },
        ]);
      },
    );

    it.each([
      [0, 1, 9],
      [1, 2, 8],
    ])(
      'lays the hedge on the line of the trees with join, with a setback of %i',
      (setback, top, bottom) => {
        // given
        const options = { avenues: 'join' } as const;

        // when
        const { grid } = betweenStreets(setback, options);

        // then
        expect(hedgeRows(grid)).toEqual([top, bottom]);
        const line = Array.from({ length: 13 }, (_, x) => tileAt(grid, x, top));
        expect(line).toContain(Tile.Tree);
        expect(line).toContain(HEDGE);
      },
    );

    it('leaves a block with no room behind its trees without a hedge', () => {
      // given
      const options = {};

      // when
      const { hedges } = betweenStreets(3, options);

      // then
      expect(hedges).toEqual([]);
    });

    it('lets the trees on the road itself be', () => {
      // given
      const steps = (on: boolean) =>
        pipeline(
          grassMap(80, 40),
          [
            layStreets(),
            layAvenues({ on: 'road', chance: on ? 1 : 0 }),
            layHedges({ around: 1, split: 0 }),
          ],
          { random: () => 0.5 },
        );

      // when
      const [without, beside] = [steps(false), steps(true)];

      // then
      expect(beside.avenues.length).toBeGreaterThan(0);
      expect(beside.hedges.map(({ sections }) => sections)).toEqual(
        without.hedges.map(({ sections }) => sections),
      );
    });

    it.each([
      ['behind', 0],
      ['behind', 1],
      ['behind', 2],
      ['join', 0],
      ['join', 1],
      ['join', 2],
    ] as const)(
      'keeps every tree of the avenues out of the hedges of a town, and the hedges tight, with %s and a setback of %i',
      (avenues, setback) => {
        let checked = 0;
        for (const seed of SEEDS) {
          // given
          const options = { around: 1, avenues, tile: HEDGE };

          // when
          const { grid, hedges, ...extras } = pipeline(
            grassMap(80, 40),
            [
              layTownWall({ inset: 0, sides: seed % 2 ? [] : undefined }),
              placeSquares(),
              layStreets(),
              // the same tile, so that joined trees shut the hedge
              layAvenues({ setback, tile: HEDGE }),
              layHedges(options),
            ],
            { random: mulberry32(seed) },
          );

          // then
          const trees = extras.avenues.flatMap(({ trees: tiles }) => tiles);
          expect(trees.length).toBeGreaterThan(0);
          for (const { around, sections, openings } of hedges) {
            if (around) {
              const inside = trees.filter(({ x, y }) =>
                sections.some((section) => holds(section, x, y)),
              );
              expect(inside, `seed ${String(seed)}`).toEqual([]);
              const reached = walk(
                grid,
                sections.flatMap(tilesOf),
                true,
                openings,
              );
              const roads = [...reached].filter((key) => {
                const [x = 0, y = 0] = key.split(',').map(Number);
                return grid.get(x, y) === Tile.Road;
              });
              expect(roads, `seed ${String(seed)}`).toEqual([]);
              // and out through its openings to a street
              const out = walk(grid, sections.flatMap(tilesOf), false);
              expect(
                [...out].some((key) => {
                  const [x = 0, y = 0] = key.split(',').map(Number);
                  return grid.get(x, y) === Tile.Road;
                }),
              ).toBe(true);
              ++checked;
            }
          }
        }
        expect(checked).toBeGreaterThan(20);
      },
    );
  });

  it.each([
    ['around', { around: 2 }],
    ['openings', { openings: { min: 0, max: 1 } }],
    ['openingWidth', { openingWidth: { min: 0, max: 1 } }],
    ['split', { split: -1 }],
    ['avenues', { avenues: 'before' }],
    ['tile', { tile: 256 }],
  ])('throws a RangeError for a bad %s', (name, options) => {
    // given
    const make = () => layHedges(options as LayHedgesOptions);

    // when / then
    expect(make).toThrow(RangeError);
    expect(make).toThrow(name);
  });

  it('marks the sections inside a hedge round a block as plots', () => {
    // given
    const options = { around: 1, split: 1 };

    // when
    const { hedges, plots } = inBlock(options);

    // then
    expect(plots).toEqual(
      hedges[0]?.sections.map((area) => ({ kind: 'garden', area })),
    );
    expect(plots).toHaveLength(2);
  });

  it('marks no plots in a block with a hedge only across it', () => {
    // given
    const options = { around: 0, split: 1 };

    // when
    const { hedges, plots } = inBlock(options);

    // then
    expect(hedges).toHaveLength(1);
    expect(plots).toEqual([]);
  });
});
