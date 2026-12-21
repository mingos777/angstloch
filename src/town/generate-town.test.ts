import { describe, expect, it } from 'vitest';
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

  it('throws a RangeError for a width that is not a positive integer', () => {
    // given
    const options = { width: 0, height: 40 };

    // when
    const run = () => generateTown(options);

    // then
    expect(run).toThrow(RangeError);
  });
});
