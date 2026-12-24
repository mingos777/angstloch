import { describe, expect, it } from 'vitest';
import type { Grid } from '../core/grid';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { mulberry32 } from '../test-helpers/mulberry32';
import { generateTown } from './generate-town';
import type { TownStepOptions } from './town-options';

function town(options: TownStepOptions = {}, seed = 1) {
  return generateTown({
    width: 80,
    height: 40,
    random: mulberry32(seed),
    ...options,
  });
}

function count(grid: Grid, tile: number): number {
  let found = 0;
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      found += grid.get(x, y) === tile ? 1 : 0;
    }
  }
  return found;
}

/** How many of `points` a walk over road alone, in four directions, reaches from the first. */
function countReached(grid: Grid, points: readonly Point[]): number {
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
      if (grid.get(next.x, next.y) === Tile.Road && !seen.has(key(next))) {
        seen.add(key(next));
        queue.push(next);
      }
    }
  }
  return points.filter((point) => seen.has(key(point))).length;
}

describe('generateTown', () => {
  it('builds a walled town round a market square by default', () => {
    // given
    const options = {};

    // when
    const { wall, rooms, roomGroups, streets } = town(options);

    // then
    expect(wall?.sides).toEqual(['top', 'right', 'bottom', 'left']);
    expect(rooms[0]?.kind).toBe('square');
    expect(streets.length).toBeGreaterThan(0);
    expect(roomGroups.some(({ kind }) => kind === 'building')).toBe(true);
  });

  it('opens every gate as road by default, one exit each', () => {
    for (const seed of [1, 2, 3]) {
      // given
      const options = { wall: { gates: { min: 1, max: 2 } } };

      // when
      const { grid, wall, exits } = town(options, seed);

      // then
      const gates = wall?.gates ?? [];
      expect(exits.length).toBe(gates.length);
      for (const { area } of gates) {
        for (let y = area.y; y < area.y + area.height; ++y) {
          for (let x = area.x; x < area.x + area.width; ++x) {
            expect(grid.get(x, y)).toBe(Tile.Road);
          }
        }
      }
    }
  });

  it('leaves the gates shut with gates false', () => {
    // given
    const options = { gates: false as const };

    // when
    const { grid, wall, exits } = town(options);

    // then
    expect(exits).toEqual([]);
    for (const { area } of wall?.gates ?? []) {
      expect(grid.get(area.x, area.y)).toBe(Tile.Wall);
    }
  });

  it('builds an open town with wall false, its streets off the open sides', () => {
    // given
    const options = { wall: false as const };

    // when
    const { wall, exits, streetEnds } = town(options);

    // then
    expect(wall).toBeUndefined();
    expect(exits).toEqual([]);
    expect(streetEnds.length).toBeGreaterThan(0);
  });

  it('leaves the square out with market false', () => {
    // given
    const options = { market: false as const };

    // when
    const { rooms } = town(options);

    // then
    expect(rooms.some(({ kind }) => kind === 'square')).toBe(false);
  });

  it('gives each key to its own step', () => {
    // given
    const options = {
      wall: { thickness: 2 },
      market: { width: { min: 8, max: 8 }, height: { min: 5, max: 5 } },
      buildings: { roomSize: { min: 1, max: 99 } },
    };

    // when
    const { wall, rooms, roomGroups } = town(options);

    // then
    expect(wall?.thickness).toBe(2);
    expect(rooms[0]).toMatchObject({ kind: 'square', width: 8, height: 5 });
    expect(
      roomGroups.every(
        (group) => group.kind !== 'building' || group.rooms.length === 1,
      ),
    ).toBe(true);
  });

  it('plants no trees and no hedges by default', () => {
    // given
    const plain = {};
    const off = { avenues: false as const, hedges: false as const };

    // when
    const byDefault = town(plain);
    const switchedOff = town(off);

    // then
    expect(byDefault.avenues).toEqual([]);
    expect(byDefault.hedges).toEqual([]);
    expect(count(byDefault.grid, Tile.Tree)).toBe(0);
    expect(switchedOff.grid.toString()).toBe(byDefault.grid.toString());
  });

  it('plants avenues on the main streets by default, after the buildings', () => {
    // given
    const plain = town();

    // when
    const { grid, streets, avenues, roomGroups } = town({ avenues: {} });

    // then
    const mains = streets.filter(({ rank }) => rank === 'main');
    expect(avenues.length).toBeGreaterThan(0);
    for (const { road, on, trees } of avenues) {
      expect(on).toBe('road');
      expect(mains).toContainEqual(road);
      for (const { x, y } of trees) {
        expect(grid.get(x, y)).toBe(Tile.Tree);
        expect(plain.grid.get(x, y)).toBe(Tile.Road);
      }
    }
    expect(roomGroups).toEqual(plain.roomGroups);
  });

  it('plants avenues on the verge before the hedges and the buildings', () => {
    // given
    const options = {
      avenues: { on: 'verge' as const },
      hedges: { around: 1, split: 0, tile: 130 },
    };

    // when
    const { grid, avenues, hedges } = town(options);

    // then
    const trees = avenues.flatMap((avenue) => avenue.trees);
    expect(trees.length).toBeGreaterThan(0);
    expect(avenues.every(({ on }) => on === 'verge')).toBe(true);
    expect(trees.every(({ x, y }) => grid.get(x, y) === Tile.Tree)).toBe(true);
    expect(hedges.length).toBeGreaterThan(0);
  });

  it('lays hedges before the buildings, which keep off them', () => {
    // given
    const options = { hedges: { around: 1, tile: 130 } };

    // when
    const { grid, hedges, avenues, roomGroups } = town(options);

    // then
    const tiles = hedges.flatMap((hedge) => hedge.tiles);
    expect(tiles.length).toBeGreaterThan(0);
    for (const { x, y } of tiles) {
      expect(grid.get(x, y)).toBe(130);
    }
    expect(avenues).toEqual([]);
    expect(roomGroups.length).toBeGreaterThan(0);
  });

  it('keeps every gate open past the avenues and the hedges', () => {
    for (const on of ['road', 'verge'] as const) {
      for (let seed = 1; seed <= 10; ++seed) {
        // given
        const options = { avenues: { on }, hedges: { around: 1 } };

        // when
        const { grid, wall, exits } = town(options, seed);

        // then
        expect(exits.length).toBe(wall?.gates.length);
        expect(countReached(grid, exits)).toBe(exits.length);
      }
    }
  });

  it('makes the same town for the same seed', () => {
    // given
    const seed = 5;

    // when
    const first = town({}, seed);
    const second = town({}, seed);

    // then
    expect(second.grid.toString()).toBe(first.grid.toString());
  });

  it('reports one attempt and no failures when the first map is built', () => {
    // given
    const options = {};

    // when
    const { attempts, failures } = town(options);

    // then
    expect(attempts).toBe(1);
    expect(failures).toEqual([]);
  });

  it('throws a RangeError for a bad option of a step', () => {
    // given
    const options = { wall: { thickness: 3 } };

    // when
    const run = () => town(options);

    // then
    expect(run).toThrow(RangeError);
  });

  it.each([
    { avenues: { chance: 2 } },
    { avenues: { on: 'verge' as const, chance: 2 } },
    { hedges: { around: 2 } },
  ])('throws a RangeError for a bad option of the planting: %j', (options) => {
    // given
    const run = () => town(options);

    // when
    const attempt = expect(run);

    // then
    attempt.toThrow(RangeError);
  });

  it('throws a RangeError for a width that is not a positive integer', () => {
    // given
    const options = { width: 0, height: 40 };

    // when
    const run = () => generateTown(options);

    // then
    expect(run).toThrow(RangeError);
  });

  it('reports the plots of every step', () => {
    // given
    const options = { hedges: { around: 0.5 }, buildings: { fill: 0.5 } };

    // when
    const { plots } = town(options);

    // then
    expect(new Set(plots.map(({ kind }) => kind))).toEqual(
      new Set(['block', 'garden', 'lot']),
    );
  });
});
