import { describe, expect, it } from 'vitest';
import type { Area } from '../core/area';
import type { Grid } from '../core/grid';
import { Tile } from '../core/tile';
import type { TileValue } from '../core/tile-value';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import type { Hedge } from '../planting/hedge';
import { layAvenues } from '../planting/lay-avenues';
import { layHedges } from '../planting/lay-hedges';
import type { LayHedgesOptions } from '../planting/lay-hedges-options';
import type { RoomGroup } from '../rooms/room-group';
import type { RoomTemplate } from '../rooms/templates/room-template';
import { TemplateCell } from '../rooms/templates/template-cell';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layStreets } from './lay-streets';
import { placeBuildings } from './place-buildings';
import type { PlaceBuildingsOptions } from './place-buildings-options';
import { placeSquares } from './place-squares';

const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);

const HEDGE = 130;

const NEXT = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

interface TownSpec {
  hedges?: LayHedgesOptions;
  buildings?: PlaceBuildingsOptions;
  /** The setback of an avenue along the main streets, if there is one. */
  setback?: number;
}

/** A town whose blocks all have a hedge round them, if they have room for one. */
function town(seed: number, { hedges, buildings, setback }: TownSpec = {}) {
  const result = pipeline(
    emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
    [
      layStreets(),
      layAvenues({
        roads: 'main',
        chance: setback === undefined ? 0 : 1,
        setback,
      }),
      layHedges({ around: 1, split: 0.3, tile: HEDGE, ...hedges }),
      placeBuildings(buildings),
    ],
    { random: mulberry32(seed) },
  );
  return { ...result, buildings: buildingsOf(result.roomGroups) };
}

const buildingsOf = (groups: readonly RoomGroup[]) =>
  groups.flatMap((group) => (group.kind === 'building' ? [group] : []));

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

const within = (inner: Area, outer: Area) =>
  holds(outer, inner.x, inner.y) &&
  holds(outer, inner.x + inner.width - 1, inner.y + inner.height - 1);

const overlaps = (a: Area, b: Area) =>
  tilesOf(a).some(([x, y]) => holds(b, x, y));

/** Every tile that can be walked to from the roads, with hedges and walls in the way. */
function walkFromRoads(grid: Grid): Set<string> {
  const queue = tilesOf({
    x: 0,
    y: 0,
    width: grid.width,
    height: grid.height,
  }).filter(([x, y]) => grid.get(x, y) === Tile.Road);
  const seen = new Set(queue.map(String));
  for (let next = queue.pop(); next; next = queue.pop()) {
    for (const [dx, dy] of NEXT) {
      const [x, y] = [next[0] + dx, next[1] + dy];
      const tile: TileValue = grid.get(x, y);
      if (
        grid.inBounds(x, y) &&
        tile !== Tile.Wall &&
        tile !== HEDGE &&
        !seen.has(String([x, y]))
      ) {
        seen.add(String([x, y]));
        queue.push([x, y]);
      }
    }
  }
  return seen;
}

describe('placeBuildings with hedges', () => {
  it.each([
    ['no avenue', {}],
    ['an avenue', { setback: 0 }],
    ['an avenue with a setback of 2', { setback: 2 }],
    [
      'an avenue joined by the hedges',
      { setback: 1, hedges: { avenues: 'join' } },
    ],
  ] as const)(
    'builds inside the hedges, at most one building behind each opening, its door in line with it, with %s',
    (_, spec) => {
      let count = 0;
      for (const seed of SEEDS) {
        // given
        const options = spec;

        // when
        const { grid, hedges, buildings } = town(seed, options);

        // then
        for (const { block, sections, openings } of hedges) {
          const inside = buildings.filter(({ footprint }) =>
            overlaps(footprint, block),
          );
          count += inside.length;
          const used = inside.map(({ footprint, doors, front }) => {
            expect(sections.some((section) => within(footprint, section))).toBe(
              true,
            );
            // straight out of the front door, through an opening, to a road
            const [door] = doors;
            const [dx, dy] =
              NEXT[['top', 'right', 'bottom', 'left'].indexOf(front)] ??
              NEXT[0];
            let [x, y] = [(door?.x ?? 0) + dx, (door?.y ?? 0) + dy];
            let through = -1;
            while (grid.get(x, y) === Tile.Grass) {
              const at = openings.findIndex((opening) => holds(opening, x, y));
              through = at === -1 ? through : at;
              [x, y] = [x + dx, y + dy];
            }
            expect(grid.get(x, y)).toBe(Tile.Road);
            return through;
          });
          expect(used).not.toContain(-1);
          expect(new Set(used).size).toBe(used.length);
        }
      }
      expect(count).toBeGreaterThan(20);
    },
  );

  it.each([0, 1, 2])(
    'leaves no ground of a garden out of reach when hedges block the way, with a setback of %i',
    (setback) => {
      for (const seed of SEEDS) {
        // given
        const spec = { setback, buildings: { backDoors: 0 } };

        // when
        const { grid, hedges } = town(seed, spec);

        // then
        const reached = walkFromRoads(grid);
        const lost = hedges
          .flatMap(({ sections }) => sections.flatMap(tilesOf))
          .filter(
            ([x, y]) =>
              grid.get(x, y) === Tile.Grass &&
              // the edge of the map is not walked
              x > 0 &&
              y > 0 &&
              x < 79 &&
              y < 39 &&
              !reached.has(String([x, y])),
          );
        expect(lost, `seed ${String(seed)}`).toEqual([]);
      }
    },
  );

  it('leaves the hedges and the ground of their openings as they were', () => {
    for (const seed of SEEDS) {
      // given
      const spec = { setback: 0 };

      // when
      const { grid, hedges } = town(seed, spec);

      // then
      for (const { tiles, openings, splitOpening } of hedges) {
        for (const { x, y } of tiles) {
          expect(grid.get(x, y)).toBe(HEDGE);
        }
        for (const [x, y] of [
          ...openings,
          ...(splitOpening ? [splitOpening] : []),
        ].flatMap(tilesOf)) {
          expect(grid.get(x, y)).toBe(Tile.Grass);
        }
      }
    }
  });

  it('leaves every hedged block a park with a hedged of 0', () => {
    for (const seed of SEEDS) {
      // given
      const buildings = { hedged: 0 };

      // when
      const result = town(seed, { buildings });

      // then
      expect(result.hedges.length).toBeGreaterThan(0);
      for (const { block } of result.hedges) {
        expect(
          result.buildings.some(({ footprint }) => overlaps(footprint, block)),
        ).toBe(false);
      }
    }
  });

  it('builds in some hedged blocks with a hedged between', () => {
    // given
    const count = (hedged: number) =>
      SEEDS.reduce(
        (sum, seed) =>
          sum + town(seed, { buildings: { hedged } }).buildings.length,
        0,
      );

    // when
    const [none, some, all] = [count(0), count(0.5), count(1)];

    // then
    expect(some).toBeGreaterThan(none);
    expect(some).toBeLessThan(all);
  });

  it('keeps templates out of the parks', () => {
    for (const seed of SEEDS) {
      // given
      const { Wall: W, Floor: F, Exit: E } = TemplateCell;
      const chapel = {
        cells: [
          [W, W, W],
          [W, F, W],
          [W, E, W],
        ],
        rotate: [0, 90, 180, 270],
        setback: { min: 1, max: 1 },
      } satisfies RoomTemplate;

      // when
      const { hedges, roomGroups } = pipeline(
        emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
        [
          layStreets(),
          layHedges({ around: 0.7 }),
          placeBuildings({ hedged: 0, templates: [chapel] }),
        ],
        { random: mulberry32(seed), attempts: 10 },
      );

      // then
      for (const { block } of hedges.filter(({ around }) => around)) {
        expect(
          buildingsOf(roomGroups).some(({ footprint }) =>
            overlaps(footprint, block),
          ),
        ).toBe(false);
      }
    }
  });

  it('leaves the plots behind the openings empty by fill', () => {
    // given
    const buildings = { fill: 0 };

    // when
    const result = town(1, { buildings });

    // then
    expect(result.buildings).toEqual([]);
  });

  it('builds along the streets of a block with a hedge across it only', () => {
    // given
    const spec = { hedges: { around: 0, split: 1 }, buildings: { hedged: 0 } };

    // when
    const { hedges, buildings } = town(1, spec);

    // then
    expect(
      buildings.filter(({ footprint }) =>
        hedges.some(({ block }) => overlaps(footprint, block)),
      ).length,
    ).toBeGreaterThan(5);
  });

  it('finds the gardens of a smaller area', () => {
    let count = 0;
    for (const seed of SEEDS) {
      // given
      const size = { min: 30, max: 30 };

      // when
      const { hedges, buildings } = town(seed, {
        buildings: { area: { width: size, height: size } },
      });

      // then
      for (const { footprint } of buildings) {
        const home = hedges.find(({ block }) => overlaps(footprint, block));
        if (home) {
          ++count;
          expect(
            home.sections.some((section) => within(footprint, section)),
          ).toBe(true);
        }
      }
    }
    expect(count).toBeGreaterThan(5);
  });

  it('throws a RangeError for a hedged over 1', () => {
    // given
    const options = { hedged: 1.5 };

    // when
    const make = () => placeBuildings(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('keeps the lots of a hedged block inside its hedge', () => {
    for (const seed of SEEDS) {
      // given
      const buildings = { fill: 0 };

      // when
      const { hedges, plots } = town(seed, { buildings });

      // then
      const sections = hedges
        .filter(({ around }) => around)
        .flatMap(({ sections: ground }) => ground);
      const inHedges = (area: Area) =>
        sections.some(
          (section) =>
            area.x >= section.x &&
            area.y >= section.y &&
            area.x + area.width <= section.x + section.width &&
            area.y + area.height <= section.y + section.height,
        );
      const blocks = hedges.filter(({ around }) => around);
      const lots = plots.filter(
        ({ kind, area }) =>
          kind === 'lot' &&
          blocks.some(
            ({ block }) =>
              area.x < block.x + block.width &&
              block.x < area.x + area.width &&
              area.y < block.y + block.height &&
              block.y < area.y + area.height,
          ),
      );
      expect(lots.length).toBeGreaterThan(0);
      expect(lots.every(({ area }) => inHedges(area))).toBe(true);
    }
  });
});

describe('placeBuildings round a square inside a hedge', () => {
  const one = { min: 1, max: 1 };

  /** Hedged fields, one of them with a yard near its middle. */
  function farm(seed: number, buildings: PlaceBuildingsOptions, split = 0) {
    const result = pipeline(
      emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
      [
        layStreets({
          blockDepth: { min: 14, max: 28 },
          blockLength: 34,
        }),
        layHedges({ around: 1, split, tile: HEDGE }),
        placeSquares({
          width: { min: 7, max: 9 },
          height: { min: 5, max: 6 },
          area: { plots: ['garden'] },
          count: one,
        }),
        placeBuildings(buildings),
      ],
      { random: mulberry32(seed) },
    );
    const square = result.rooms.find(({ kind }) => kind === 'square') as Area;
    const hedge = result.hedges.find(({ sections }) =>
      sections.some((section) => within(square, section)),
    ) as Hedge;
    const yard = hedge.sections.find((section) =>
      within(square, section),
    ) as Area;
    return {
      ...result,
      square,
      hedge,
      yard,
      buildings: buildingsOf(result.roomGroups),
    };
  }

  /** Whether a tile lies straight beside the square, at most a tile of ground between them. */
  const isBeside = (
    { x, y, width, height }: Area,
    [dx, dy]: [number, number],
  ) =>
    holds({ x: x - 2, y, width: width + 4, height }, dx, dy) ||
    holds({ x, y: y - 2, width, height: height + 4 }, dx, dy);

  it('builds round the square alone, facing it, with a hedged of 0', () => {
    let count = 0;
    for (const seed of SEEDS) {
      // when
      const { buildings, square, yard } = farm(seed, { hedged: 0 });

      // then
      count += buildings.length;
      for (const { footprint, doors } of buildings) {
        const [front] = doors;
        expect(within(footprint, yard)).toBe(true);
        expect(front && isBeside(square, [front.x, front.y])).toBe(true);
      }
    }
    expect(count / SEEDS.length).toBeGreaterThan(2);
  });

  it('keeps the openings of the hedge clear, and the yard within reach of the lanes', () => {
    for (const seed of SEEDS) {
      // when
      const { grid, buildings, hedge, square } = farm(seed, { hedged: 0 });

      // then
      for (const { x, y, width, height } of hedge.openings) {
        const around = {
          x: x - 1,
          y: y - 1,
          width: width + 2,
          height: height + 2,
        };
        expect(
          buildings.some(({ footprint }) => overlaps(footprint, around)),
        ).toBe(false);
      }
      const seen = new Set<string>();
      const pending = [[square.x, square.y] as [number, number]];
      let isOnLane = false;
      for (let at = pending.pop(); at; at = pending.pop()) {
        const [x, y] = at;
        const tile: TileValue = grid.get(x, y);
        if (
          !grid.inBounds(x, y) ||
          seen.has(String(at)) ||
          tile === Tile.Wall ||
          tile === Tile.Door ||
          tile === HEDGE
        ) {
          continue;
        }
        seen.add(String(at));
        isOnLane ||= tile === Tile.Road && !holds(square, x, y);
        pending.push(
          ...NEXT.map(([dx, dy]): [number, number] => [x + dx, y + dy]),
        );
      }
      expect(isOnLane).toBe(true);
    }
  });

  it('puts templates on the square of a yard', () => {
    // given
    const { Wall: W, Floor: F, Door: D } = TemplateCell;
    const barn: RoomTemplate = {
      name: 'barn',
      cells: [
        [W, W, W, W, W],
        [W, F, F, F, W],
        [W, W, D, W, W],
      ],
      placement: 'square',
      rotate: [0, 90, 180, 270],
    };

    // when
    const { buildings, square, yard } = farm(1, {
      hedged: 0,
      fill: 0,
      templates: [barn],
    });

    // then
    expect(buildings).toHaveLength(1);
    const [{ footprint, doors } = { footprint: square, doors: [] }] = buildings;
    expect(within(footprint, yard)).toBe(true);
    expect(isBeside(square, [doors[0]?.x ?? -1, doors[0]?.y ?? -1])).toBe(true);
  });

  it('leaves the section across a hedge from the yard to hedged', () => {
    // given
    const inOther = (hedged: number) =>
      SEEDS.flatMap((seed) => {
        const { buildings, hedge, yard } = farm(seed, { hedged }, 1);
        return buildings.filter(({ footprint }) =>
          hedge.sections.some(
            (section) => section !== yard && within(footprint, section),
          ),
        );
      }).length;

    // when
    const [none, some] = [inOther(0), inOther(1)];

    // then
    expect(none).toBe(0);
    expect(some).toBeGreaterThan(0);
  });

  it('builds behind the openings of the other hedges as before', () => {
    // when
    const { buildings, hedge } = farm(1, { hedged: 1 });

    // then
    expect(
      buildings.some(({ footprint }) => !overlaps(footprint, hedge.block)),
    ).toBe(true);
  });
});
