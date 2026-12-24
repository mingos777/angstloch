import { describe, expect, it } from 'vitest';
import type { Area } from '../core/area';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layTownWall } from './lay-town-wall';
import type { LayTownWallOptions } from './lay-town-wall-options';
import type { TownGate } from '../rooms/town-gate';
import type { TownSide } from '../rooms/town-side';

const SIDES: readonly TownSide[] = ['top', 'right', 'bottom', 'left'];

const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);

const grassMap = () => emptyMap({ width: 80, height: 40, tile: Tile.Grass });

function lay(options: LayTownWallOptions = {}, seed = 1) {
  return pipeline(grassMap(), [layTownWall(options)], {
    random: mulberry32(seed),
  });
}

const inside = (box: Area, x: number, y: number) =>
  x >= box.x && y >= box.y && x < box.x + box.width && y < box.y + box.height;

describe('layTownWall', () => {
  it('walls the area, set in by inset, round the interior', () => {
    // given
    const options = { inset: 3 };

    // when
    const { grid, townWalls } = lay(options);

    // then
    const [wall] = townWalls;
    expect(wall?.area).toEqual({ x: 3, y: 3, width: 74, height: 34 });
    expect(wall?.interior).toEqual({ x: 4, y: 4, width: 72, height: 32 });
    for (let y = 0; y < 40; ++y) {
      for (let x = 0; x < 80; ++x) {
        const onWall =
          wall !== undefined &&
          inside(wall.area, x, y) &&
          !inside(wall.interior, x, y);
        expect(grid.get(x, y)).toBe(onWall ? Tile.Wall : Tile.Grass);
      }
    }
  });

  it('makes the wall as thick as thickness', () => {
    // given
    const options = { inset: 0, thickness: 2 };

    // when
    const { townWalls } = lay(options);

    // then
    expect(townWalls[0]?.interior).toEqual({
      x: 2,
      y: 2,
      width: 76,
      height: 36,
    });
  });

  it.each([Tile.Tree, 130])(
    'makes the wall of the tile %i, gates included',
    (tile) => {
      // given
      const options = { tile };

      // when
      const { grid } = lay(options);

      // then
      const stone = lay().grid;
      for (let y = 0; y < 40; ++y) {
        for (let x = 0; x < 80; ++x) {
          expect(grid.get(x, y)).toBe(
            stone.get(x, y) === Tile.Wall ? tile : Tile.Grass,
          );
        }
      }
    },
  );

  it('reserves the gates of a hedge Openable', () => {
    // given
    const options = { tile: Tile.Tree };

    // when
    const { reserved } = lay(options);

    // then
    expect(reserved).toEqual(lay().reserved);
    expect(reserved).toContain(Reserve.Openable);
  });

  it('throws a RangeError for a tile over 255', () => {
    // given
    const options = { tile: 256 } as LayTownWallOptions;

    // when
    const make = () => layTownWall(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('leaves the sides without a wall open to the edge of the area', () => {
    // given
    const options = { sides: ['right', 'bottom'] as const, inset: 2 };

    // when
    const { grid, townWalls } = lay(options);

    // then
    expect(townWalls[0]?.area).toEqual({ x: 0, y: 0, width: 78, height: 38 });
    expect(townWalls[0]?.interior).toEqual({
      x: 0,
      y: 0,
      width: 77,
      height: 37,
    });
    expect(grid.get(77, 0)).toBe(Tile.Wall);
    expect(grid.get(0, 37)).toBe(Tile.Wall);
    expect(grid.get(0, 0)).toBe(Tile.Grass);
  });

  it('reserves the wall Solid and the gates Openable', () => {
    for (const seed of SEEDS) {
      // given
      const options = {};

      // when
      const { reserved, townWalls } = lay(options, seed);

      // then
      const [wall] = townWalls;
      for (let y = 0; y < 40; ++y) {
        for (let x = 0; x < 80; ++x) {
          if (
            !wall ||
            !inside(wall.area, x, y) ||
            inside(wall.interior, x, y)
          ) {
            continue;
          }
          const gate = wall.gates.some(({ area }) => inside(area, x, y));
          expect(reserved[y * 80 + x]).toBe(
            gate ? Reserve.Openable : Reserve.Solid,
          );
        }
      }
    }
  });

  it('puts gates on every walled side, across the wall, clear of the corners', () => {
    for (const seed of SEEDS) {
      // given
      const options = { thickness: 2, gateWidth: { min: 2, max: 4 } };

      // when
      const { grid, townWalls } = lay(options, seed);

      // then
      const wall = townWalls[0];
      expect(wall?.gates.map(({ side }) => side)).toEqual([
        'top',
        'right',
        'bottom',
        'left',
      ]);
      for (const { side, area } of wall?.gates ?? []) {
        const across = side === 'top' || side === 'bottom';
        expect(across ? area.height : area.width).toBe(2);
        expect(across ? area.width : area.height).toBeGreaterThanOrEqual(2);
        expect(across ? area.width : area.height).toBeLessThanOrEqual(4);
        for (let y = area.y; y < area.y + area.height; ++y) {
          for (let x = area.x; x < area.x + area.width; ++x) {
            expect(grid.get(x, y)).toBe(Tile.Wall);
          }
        }
        const interior = wall?.interior ?? area;
        if (across) {
          expect(area.x).toBeGreaterThan(interior.x);
          expect(area.x + area.width).toBeLessThan(interior.x + interior.width);
        } else {
          expect(area.y).toBeGreaterThan(interior.y);
          expect(area.y + area.height).toBeLessThan(
            interior.y + interior.height,
          );
        }
      }
    }
  });

  it('keeps the gates of a side apart', () => {
    for (const seed of SEEDS) {
      // given
      const options = { gates: { min: 3, max: 3 } };

      // when
      const { townWalls } = lay(options, seed);

      // then
      const top = (townWalls[0]?.gates ?? [])
        .filter(({ side }) => side === 'top')
        .map(({ area }) => area);
      expect(top.length).toBe(3);
      for (let i = 1; i < top.length; ++i) {
        const before = top[i - 1] as Area;
        expect((top[i] as Area).x).toBeGreaterThan(before.x + before.width);
      }
    }
  });

  it('lays a wall with no gates', () => {
    // given
    const options = { gates: { min: 0, max: 0 } };

    // when
    const { townWalls } = lay(options);

    // then
    expect(townWalls[0]?.gates).toEqual([]);
  });

  it('throws an ordinary Error when the wall leaves no ground inside', () => {
    // given
    const options = {
      inset: 3,
      area: { width: { min: 7, max: 7 }, height: { min: 7, max: 7 } },
    };

    // when
    const run = () =>
      pipeline(grassMap(), [layTownWall(options)], {
        random: mulberry32(1),
        attempts: 1,
      });

    // then
    expect(run).toThrow(Error);
  });

  it('throws a RangeError for a thickness of 3', () => {
    // given
    const options = { thickness: 3 };

    // when
    const make = () => layTownWall(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for a side named twice', () => {
    // given
    const options: LayTownWallOptions = { sides: ['top', 'top'] };

    // when
    const make = () => layTownWall(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for a negative inset', () => {
    // given
    const options = { inset: -1 };

    // when
    const make = () => layTownWall(options);

    // then
    expect(make).toThrow(RangeError);
  });

  describe('with totalGates', () => {
    const perSide = (gates: readonly TownGate[], side: TownSide) =>
      gates.filter((gate) => gate.side === side).length;

    it('gives the wall the total number of gates where they fit', () => {
      for (const total of [0, 2, 4, 6]) {
        for (const seed of SEEDS) {
          // given
          const options = { totalGates: { min: total, max: total } };

          // when
          const { townWalls } = lay(options, seed);

          // then
          expect(townWalls[0]?.gates.length).toBe(total);
        }
      }
    });

    it('shares the gates out at random, so a side may get two while another gets none', () => {
      // given
      const options = { totalGates: { min: 4, max: 4 } };

      // when
      const walls = SEEDS.map((seed) => lay(options, seed).townWalls[0]);

      // then
      const uneven = walls.filter((wall) =>
        SIDES.some((side) => perSide(wall?.gates ?? [], side) !== 1),
      );
      expect(uneven.length).toBeGreaterThan(0);
    });

    it('keeps each side within gates', () => {
      for (const seed of SEEDS) {
        // given
        const options = {
          totalGates: { min: 6, max: 6 },
          gates: { min: 1, max: 2 },
        };

        // when
        const { townWalls } = lay(options, seed);

        // then
        for (const side of SIDES) {
          const count = perSide(townWalls[0]?.gates ?? [], side);
          expect(count).toBeGreaterThanOrEqual(1);
          expect(count).toBeLessThanOrEqual(2);
        }
      }
    });

    it('moves a gate that finds no room on its side to another side', () => {
      for (const seed of SEEDS) {
        // given: a top side with room for one gate only
        const options = {
          sides: ['top', 'left'] as const,
          inset: 0,
          totalGates: { min: 4, max: 4 },
          area: {
            width: { min: 9, max: 9 },
            x: { min: 0, max: 0, anchor: 'left' as const },
          },
        };

        // when
        const { townWalls } = lay(options, seed);

        // then
        const gates = townWalls[0]?.gates ?? [];
        expect(gates.length).toBe(4);
        expect(perSide(gates, 'top')).toBeLessThanOrEqual(1);
      }
    });

    it('leaves out the gates that no side has room for', () => {
      // given
      const options = { totalGates: { min: 60, max: 60 } };

      // when
      const { townWalls } = lay(options);

      // then
      const gates = townWalls[0]?.gates ?? [];
      expect(gates.length).toBeGreaterThan(4);
      expect(gates.length).toBeLessThan(60);
    });

    it('throws a RangeError for a total the sides cannot hold with gates', () => {
      // given
      const options = {
        totalGates: { min: 9, max: 9 },
        gates: { min: 1, max: 2 },
      };

      // when
      const make = () => layTownWall(options);

      // then
      expect(make).toThrow(RangeError);
    });

    it('throws a RangeError for a negative total', () => {
      // given
      const options = { totalGates: { min: -1, max: 2 } };

      // when
      const make = () => layTownWall(options);

      // then
      expect(make).toThrow(RangeError);
    });
  });
});
