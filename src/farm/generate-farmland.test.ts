import { describe, expect, it } from 'vitest';
import { Tile } from '../core/tile';
import type { TileValue } from '../core/tile-value';
import type { RoomTemplate } from '../rooms/templates/room-template';
import { TemplateCell } from '../rooms/templates/template-cell';
import { mulberry32 } from '../test-helpers/mulberry32';
import type { FarmlandStepOptions } from './farmland-options';
import type { FarmlandResult } from './farmland-result';
import { generateFarmland } from './generate-farmland';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

const { Floor: F, Wall: W, Door: D } = TemplateCell;

const BARN: RoomTemplate = {
  name: 'barn',
  placement: 'square',
  rotate: [0, 90, 180, 270],
  cells: [
    [W, W, W, W, W],
    [W, F, F, F, W],
    [W, W, D, W, W],
  ],
};

const exactly = (value: number) => ({ min: value, max: value });

const PATCH = { width: exactly(12), height: exactly(8) };

function farmland(options: FarmlandStepOptions = {}, seed = 1) {
  return generateFarmland({
    width: 80,
    height: 40,
    random: mulberry32(seed),
    ...options,
  });
}

/** The names of the steps that took plots of a kind, with undefined for the open ones. */
const usersOf = ({ plots }: FarmlandResult, kind: string) =>
  plots.filter((plot) => plot.kind === kind).map(({ usedBy }) => usedBy);

describe('generateFarmland', () => {
  it('puts one yard with buildings in one of the hedged fields by default', () => {
    for (const seed of SEEDS) {
      // given
      const options = {};

      // when
      const result = farmland(options, seed);

      // then
      expect(result.streets.length).toBeGreaterThan(0);
      expect(result.hedges.length).toBe(result.blocks.length);
      expect(result.hedges.every(({ around }) => around)).toBe(true);
      expect(result.rooms.filter(({ kind }) => kind === 'square').length).toBe(
        1,
      );
      expect(result.roomGroups.length).toBeGreaterThan(0);
      expect(
        usersOf(result, 'garden').filter((user) => user === 'placeSquares')
          .length,
      ).toBe(1);
    }
  });

  it('shares the other fields between orchards, vineyards and pasture', () => {
    // given
    const seeds = SEEDS;

    // when
    const users = new Set(
      seeds.flatMap((seed) => usersOf(farmland({}, seed), 'garden')),
    );

    // then
    expect(users).toEqual(
      new Set(['placeSquares', 'plantOrchard', 'plantVineyard', undefined]),
    );
  });

  it('builds in the field of the yard only', () => {
    for (const seed of SEEDS) {
      // given
      const options = {};

      // when
      const { plots, roomGroups } = farmland(options, seed);

      // then
      const field = plots.find(({ usedBy }) => usedBy === 'placeSquares')?.area;
      const inField = roomGroups.every(
        (group) =>
          group.kind === 'building' &&
          field !== undefined &&
          group.footprint.x >= field.x &&
          group.footprint.y >= field.y &&
          group.footprint.x + group.footprint.width <= field.x + field.width &&
          group.footprint.y + group.footprint.height <= field.y + field.height,
      );
      expect(inField).toBe(true);
    }
  });

  it('leaves out the steps that are false', () => {
    // given
    const options = {
      hedges: false as const,
      yard: false as const,
      buildings: false as const,
      orchards: false as const,
      vineyards: false as const,
    };

    // when
    const result = farmland(options);

    // then
    expect(result.streets.length).toBeGreaterThan(0);
    expect(result.hedges).toEqual([]);
    expect(result.rooms).toEqual([]);
    expect(result.roomGroups).toEqual([]);
    expect(result.grid.toString()).toMatch(/^["=\n]+$/);
  });

  it('puts the yard and the crops in the bare fields without hedges', () => {
    // given
    const options = { hedges: false as const };

    // when
    const users = new Set(
      SEEDS.flatMap((seed) => usersOf(farmland(options, seed), 'block')),
    );

    // then
    expect(users).toEqual(
      new Set(['placeSquares', 'plantOrchard', 'plantVineyard', undefined]),
    );
  });

  it('uses hedged and bare fields alike when only some have a hedge', () => {
    // given
    const options = { hedges: { around: 0.5 } };

    // when
    const users = { hedged: new Set(), bare: new Set() };
    for (const seed of SEEDS) {
      const { plots, hedges } = farmland(options, seed);
      for (const { kind, area, usedBy } of plots) {
        const hedged = hedges.some(
          ({ block }) => block.x === area.x && block.y === area.y,
        );
        if (kind === 'garden') {
          users.hedged.add(usedBy);
        } else if (kind === 'block' && !hedged) {
          users.bare.add(usedBy);
        }
      }
    }

    // then
    const all = new Set([
      'placeSquares',
      'plantOrchard',
      'plantVineyard',
      undefined,
    ]);
    expect(users.hedged).toEqual(all);
    expect(users.bare).toEqual(all);
  });

  it('keeps the crops inside the hedge of a hedged field', () => {
    for (const seed of SEEDS) {
      // given
      const hedge: TileValue = 130;
      const options = { hedges: { around: 0.5, tile: hedge } };

      // when
      const { grid, hedges } = farmland(options, seed);

      // then
      const tiles = hedges.flatMap((laid) => laid.tiles);
      expect(tiles.every(({ x, y }) => grid.get(x, y) === hedge)).toBe(true);
    }
  });

  it('lays no lanes and no hedges with lanes false', () => {
    // given
    const options: FarmlandStepOptions = {
      lanes: false,
      hedges: { around: 1 },
      orchards: { area: PATCH },
      vineyards: { area: PATCH },
    };

    // when
    const result = farmland(options);

    // then
    expect(result.streets).toEqual([]);
    expect(result.blocks).toEqual([]);
    expect(result.streetEnds).toEqual([]);
    expect(result.hedges).toEqual([]);
    expect(result.rooms.some(({ kind }) => kind === 'square')).toBe(true);
    expect(result.roomGroups.length).toBeGreaterThan(0);
  });

  it('covers the map round the yard with a single crop without lanes', () => {
    // given
    const options = { lanes: false as const, orchards: false as const };

    // when
    const { grid } = farmland(options);

    // then
    const [top, bottom] = [2, 37].map((row) =>
      Array.from({ length: 80 }, (_, x) => grid.get(x, row)),
    );
    expect(top).toContain(Tile.Vine);
    expect(bottom).toContain(Tile.Vine);
  });

  it.each<FarmlandStepOptions>([
    { lanes: false },
    { lanes: false, orchards: { gap: 2 }, vineyards: {} },
  ])('throws a RangeError for two crops over the whole map: %j', (options) => {
    // given
    const run = () => farmland(options);

    // when
    const attempt = expect(run);

    // then
    attempt.toThrow(/orchards and vineyards would both cover/);
  });

  it('gives each key to its own step', () => {
    // given
    const options: FarmlandStepOptions = {
      lanes: { laneWidth: exactly(3) },
      hedges: { tile: 130 },
      yard: { width: exactly(7), height: exactly(5) },
      buildings: { templates: [BARN] },
      orchards: { tile: 131, count: exactly(1) },
      vineyards: { tile: 132, count: exactly(1) },
      track: { roadTile: 133 },
    };

    // when
    const result = farmland(options);

    // then
    const { grid, streets, rooms } = result;
    expect(
      streets
        .filter(({ rank }) => rank === 'lane')
        .some(({ width }) => width === 3),
    ).toBe(true);
    expect(rooms.find(({ kind }) => kind === 'square')).toMatchObject({
      width: 7,
      height: 5,
    });
    expect(rooms.some(({ template }) => template === 0)).toBe(true);
    const tiles = new Set<number>();
    for (let y = 0; y < grid.height; ++y) {
      for (let x = 0; x < grid.width; ++x) {
        tiles.add(grid.get(x, y));
      }
    }
    for (const tile of [130, 131, 132, 133]) {
      expect(tiles.has(tile)).toBe(true);
    }
    const users = usersOf(result, 'garden');
    expect(users.filter((user) => user === 'plantOrchard').length).toBe(1);
    expect(users.filter((user) => user === 'plantVineyard').length).toBe(1);
  });

  it('lays no track by default', () => {
    // given
    const options = {};

    // when
    const { roads, exits } = farmland(options);

    // then
    expect(roads).toEqual([]);
    expect(exits).toEqual([]);
  });

  it('lays a track from the yard to the edge of the map on request', () => {
    for (const seed of SEEDS) {
      // given
      const options = { track: {} };

      // when
      const { grid, roads, exits } = farmland(options, seed);

      // then
      expect(roads.length).toBe(1);
      expect(exits.length).toBeGreaterThan(0);
      expect(
        exits.every(
          ({ x, y }) =>
            x === 0 || y === 0 || x === grid.width - 1 || y === grid.height - 1,
        ),
      ).toBe(true);
    }
  });

  it('lays no track without a yard', () => {
    // given
    const options = {
      yard: false as const,
      buildings: false as const,
      track: {},
    };

    // when
    const { roads, failures } = farmland(options);

    // then
    expect(roads).toEqual([]);
    expect(failures).toEqual([]);
  });

  it('makes the same farmland for the same seed', () => {
    // given
    const seed = 5;

    // when
    const [first, second] = [farmland({}, seed), farmland({}, seed)];

    // then
    expect(second.grid.toString()).toBe(first.grid.toString());
  });

  it('reports one attempt and no failures when the first map is built', () => {
    // given
    const options = {};

    // when
    const { attempts, failures } = farmland(options);

    // then
    expect(attempts).toBe(1);
    expect(failures).toEqual([]);
  });

  it('makes a single field with the yard of a map with no room for lanes', () => {
    for (const seed of SEEDS) {
      // given
      const options = { width: 20, height: 15, random: mulberry32(seed) };

      // when
      const result = generateFarmland(options);

      // then
      expect(result.streets).toEqual([]);
      expect(result.blocks.length).toBe(1);
      expect(usersOf(result, 'block')).toEqual(['placeSquares']);
    }
  });

  it.each<FarmlandStepOptions>([
    { lanes: { irregularity: 2 } },
    { hedges: { around: 2 } },
    { yard: { width: exactly(0) } },
    { buildings: { fill: 2 } },
    { orchards: { gap: 0 } },
    { vineyards: { passage: 0 } },
    { track: { windiness: 2 } },
  ])('throws a RangeError for a bad option of a step: %j', (options) => {
    // given
    const run = () => farmland(options);

    // when
    const attempt = expect(run);

    // then
    attempt.toThrow(RangeError);
  });

  it('throws a RangeError for a width that is not a positive integer', () => {
    // given
    const options = { width: 0, height: 40 };

    // when
    const run = () => generateFarmland(options);

    // then
    expect(run).toThrow(RangeError);
  });
});
