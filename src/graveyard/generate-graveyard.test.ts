import { describe, expect, it } from 'vitest';
import type { Grid } from '../core/grid';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import type { RoomTemplate } from '../rooms/templates/room-template';
import { TemplateCell } from '../rooms/templates/template-cell';
import { mulberry32 } from '../test-helpers/mulberry32';
import { generateGraveyard } from './generate-graveyard';
import type { GraveyardStepOptions } from './graveyard-options';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

const { Floor: F, Wall: W, Door: D } = TemplateCell;

const CHAPEL: RoomTemplate = {
  name: 'chapel',
  rotate: [0, 90, 180, 270],
  setback: { min: 1, max: 1 },
  cells: [
    [W, W, W, W, W],
    [W, F, F, F, W],
    [W, F, F, F, W],
    [W, W, D, W, W],
  ],
};

const exactly = (value: number) => ({ min: value, max: value });

function graveyard(options: GraveyardStepOptions = {}, seed = 1) {
  return generateGraveyard({
    width: 80,
    height: 40,
    random: mulberry32(seed),
    ...options,
  });
}

/** Whether a walk from the first point over open ground, in four directions, reaches every other one. */
function areJoined(grid: Grid, points: readonly Point[]): boolean {
  const key = ({ x, y }: Point) => y * grid.width + x;
  const queue = points.slice(0, 1);
  const seen = new Set(queue.map(key));
  for (const { x, y } of queue) {
    for (const next of [
      { x: x + 1, y },
      { x: x - 1, y },
      { x, y: y + 1 },
      { x, y: y - 1 },
    ]) {
      const tile = grid.get(next.x, next.y);
      if (
        !seen.has(key(next)) &&
        (tile === Tile.Road ||
          tile === Tile.Grass ||
          tile === Tile.Door ||
          tile === Tile.Floor)
      ) {
        seen.add(key(next));
        queue.push(next);
      }
    }
  }
  return points.every((point) => seen.has(key(point)));
}

describe('generateGraveyard', () => {
  it('builds a walled graveyard with avenues, tombs and graves by default', () => {
    for (const seed of SEEDS) {
      // given
      const options = {};

      // when
      const { grid, wall, avenues, streets, rooms, graves } = graveyard(
        options,
        seed,
      );

      // then
      expect(wall?.sides).toEqual(['top', 'right', 'bottom', 'left']);
      expect(wall?.area).toEqual({ x: 0, y: 0, width: 80, height: 40 });
      expect(streets.length).toBeGreaterThan(0);
      expect(avenues.length).toBeGreaterThan(0);
      expect(rooms.length).toBeGreaterThan(0);
      expect(rooms.every(({ kind }) => kind === 'tomb')).toBe(true);
      expect(graves.length).toBeGreaterThan(100);
      expect(graves.every(({ x, y }) => grid.get(x, y) === Tile.Grave)).toBe(
        true,
      );
    }
  });

  it('hedges some of the blocks by default', () => {
    // given
    const seeds = SEEDS;

    // when
    const counts = seeds.map((seed) => {
      const { hedges, blocks } = graveyard({}, seed);
      return { hedged: hedges.length, blocks: blocks.length };
    });

    // then
    expect(counts.some(({ hedged }) => hedged > 0)).toBe(true);
    expect(counts.some(({ hedged, blocks }) => hedged < blocks)).toBe(true);
  });

  it('opens its 1 or 2 gates as road, one exit each', () => {
    for (const seed of SEEDS) {
      // given
      const options = {};

      // when
      const { grid, wall, exits } = graveyard(options, seed);

      // then
      const gates = wall?.gates ?? [];
      expect([1, 2]).toContain(gates.length);
      expect(exits.length).toBe(gates.length);
      for (const { x, y } of exits) {
        expect(grid.get(x, y)).toBe(Tile.Road);
      }
    }
  });

  it('joins the gates and the doors of the tombs by open ground', () => {
    for (const seed of SEEDS) {
      // given
      const options = {};

      // when
      const { grid, exits, roomExits } = graveyard(options, seed);

      // then
      const doors = roomExits.map(({ position }) => position);
      expect(areJoined(grid, [...exits, ...doors])).toBe(true);
    }
  });

  it('takes the gates of each side in place of its own total', () => {
    // given
    const options = { wall: { gates: exactly(1) } };

    // when
    const { wall } = graveyard(options);

    // then
    expect(wall?.gates.length).toBe(4);
  });

  it('leaves out the steps that are false', () => {
    // given
    const options = {
      wall: false as const,
      avenues: false as const,
      hedges: false as const,
      tombs: false as const,
      graves: { trees: 0 },
    };

    // when
    const result = graveyard(options);

    // then
    expect(result.wall).toBeUndefined();
    expect(result.exits).toEqual([]);
    expect(result.avenues).toEqual([]);
    expect(result.hedges).toEqual([]);
    expect(result.rooms).toEqual([]);
    expect(result.streetEnds.length).toBeGreaterThan(0);
    expect(result.graves.length).toBeGreaterThan(0);
    expect(result.grid.toString()).not.toMatch(/[T#+]/);
  });

  it('leaves the gates shut with gates false', () => {
    // given
    const options = { gates: false as const };

    // when
    const { grid, wall, exits } = graveyard(options);

    // then
    expect(exits).toEqual([]);
    expect(wall?.gates.length).toBeGreaterThan(0);
    for (const { area } of wall?.gates ?? []) {
      expect(grid.get(area.x, area.y)).toBe(Tile.Wall);
    }
  });

  it('gives each key to its own step', () => {
    // given
    const options: GraveyardStepOptions = {
      wall: { tile: 130 },
      paths: { laneWidth: exactly(3) },
      avenues: { tile: 131 },
      hedges: { around: 0.5, tile: 132 },
      tombs: { count: exactly(1), tile: 133, burials: 1, templates: [CHAPEL] },
      graves: { tile: 134, trees: 1, treeTile: 135 },
      gates: { tile: Tile.Floor },
    };

    // when
    const { grid, wall, streets, avenues, hedges, rooms, exits } =
      graveyard(options);

    // then
    expect(wall && grid.get(0, 0)).toBe(130);
    const lanes = streets.filter(({ rank }) => rank === 'lane');
    expect(lanes.map(({ width }) => width)).toContain(3);
    const [tree] = avenues.flatMap(({ trees }) => trees);
    expect(tree && grid.get(tree.x, tree.y)).toBe(131);
    const [hedge] = hedges.flatMap(({ tiles }) => tiles);
    expect(hedge && grid.get(hedge.x, hedge.y)).toBe(132);
    expect(rooms.map(({ kind }) => kind)).toEqual(['room', 'tomb']);
    const tiles = new Set<number>();
    for (let y = 0; y < grid.height; ++y) {
      for (let x = 0; x < grid.width; ++x) {
        tiles.add(grid.get(x, y));
      }
    }
    for (const tile of [133, 134, 135]) {
      expect(tiles.has(tile)).toBe(true);
    }
    for (const { x, y } of exits) {
      expect(grid.get(x, y)).toBe(Tile.Floor);
    }
  });

  it('makes the same graveyard for the same seed', () => {
    // given
    const seed = 5;

    // when
    const [first, second] = [graveyard({}, seed), graveyard({}, seed)];

    // then
    expect(second.grid.toString()).toBe(first.grid.toString());
  });

  it('reports one attempt and no failures when the first map is built', () => {
    // given
    const options = {};

    // when
    const { attempts, failures } = graveyard(options);

    // then
    expect(attempts).toBe(1);
    expect(failures).toEqual([]);
  });

  it('builds a small one too', () => {
    for (const seed of SEEDS) {
      // given
      const options = { width: 20, height: 15, random: mulberry32(seed) };

      // when
      const { graves, exits } = generateGraveyard(options);

      // then
      expect(graves.length).toBeGreaterThan(0);
      expect(exits.length).toBeGreaterThan(0);
    }
  });

  it.each<GraveyardStepOptions>([
    { wall: { thickness: 3 } },
    { paths: { irregularity: 2 } },
    { avenues: { chance: 2 } },
    { hedges: { around: 2 } },
    { tombs: { burials: 2 } },
    { graves: { gap: 0 } },
  ])('throws a RangeError for a bad option of a step: %j', (options) => {
    // given
    const run = () => graveyard(options);

    // when
    const attempt = expect(run);

    // then
    attempt.toThrow(RangeError);
  });

  it('throws a RangeError for a width that is not a positive integer', () => {
    // given
    const options = { width: 0, height: 40 };

    // when
    const run = () => generateGraveyard(options);

    // then
    expect(run).toThrow(RangeError);
  });

  it('reports its blocks and gardens as plots', () => {
    // given
    const options = { hedges: { around: 1 } };

    // when
    const { plots } = graveyard(options);

    // then
    expect(new Set(plots.map(({ kind }) => kind))).toEqual(
      new Set(['block', 'garden']),
    );
  });
});
