import { describe, expect, it } from 'vitest';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import { step } from '../pipeline/step';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layStreets } from './lay-streets';
import { placeSquares } from './place-squares';
import { layTownWall } from './lay-town-wall';
import { openExits } from '../exits/open-exits';
import type { LayStreetsOptions } from './lay-streets-options';

const grassMap = () => emptyMap({ width: 80, height: 40, tile: Tile.Grass });

function lay(options: LayStreetsOptions = {}, seed = 1) {
  return pipeline(grassMap(), [layStreets(options)], {
    random: mulberry32(seed),
  });
}

describe('layStreets', () => {
  it('paints every street as road', () => {
    // given
    const options = {};

    // when
    const { grid, streets } = lay(options);

    // then
    expect(streets.length).toBeGreaterThan(0);
    for (const { area } of streets) {
      for (let y = area.y; y < area.y + area.height; ++y) {
        for (let x = area.x; x < area.x + area.width; ++x) {
          expect(grid.get(x, y)).toBe(Tile.Road);
        }
      }
    }
  });

  it('paints nothing but the streets', () => {
    // given
    const options = {};

    // when
    const { grid, streets } = lay(options);

    // then
    const covered = streets.reduce(
      (sum, { area }) => sum + area.width * area.height,
      0,
    );
    let roads = 0;
    for (let y = 0; y < grid.height; ++y) {
      for (let x = 0; x < grid.width; ++x) {
        roads += grid.get(x, y) === Tile.Road ? 1 : 0;
      }
    }
    expect(roads).toBe(covered);
  });

  it('leaves reserved tiles alone', () => {
    // given
    const reserveRow = step('reserveRow', {}, (state) => {
      for (let x = 0; x < state.grid.width; ++x) {
        state.reserved[20 * state.grid.width + x] = Reserve.Solid;
      }
      return {};
    });

    // when
    const { grid } = pipeline(grassMap(), [reserveRow, layStreets()], {
      random: mulberry32(1),
    });

    // then
    for (let x = 0; x < grid.width; ++x) {
      expect(grid.get(x, 20)).toBe(Tile.Grass);
    }
  });

  it('lays the streets inside a smaller area, in the coordinates of the map', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      // given
      const options = {
        area: { width: { min: 30, max: 30 }, height: { min: 20, max: 20 } },
      };

      // when
      const { streets, blocks, streetEnds } = lay(options, seed);

      // then
      const boxes = [...streets.map(({ area }) => area), ...blocks];
      const left = Math.min(...boxes.map(({ x }) => x));
      const top = Math.min(...boxes.map(({ y }) => y));
      for (const box of boxes) {
        expect(box.x + box.width - left).toBeLessThanOrEqual(30);
        expect(box.y + box.height - top).toBeLessThanOrEqual(20);
      }
      for (const end of streetEnds) {
        expect([left, left + 29]).toContain(
          end.side === 'left' || end.side === 'right' ? end.x : left,
        );
      }
    }
  });

  it('appends its streets and blocks to those of the steps before it', () => {
    // given
    const half = {
      area: {
        width: { min: 38, max: 38 },
        height: { min: 38, max: 38 },
      },
    };

    // when
    const both = pipeline(grassMap(), [layStreets(half), layStreets(half)], {
      random: mulberry32(1),
    });
    const first = pipeline(grassMap(), [layStreets(half)], {
      random: mulberry32(1),
    });

    // then
    expect(both.streets.slice(0, first.streets.length)).toEqual(first.streets);
    expect(both.streets.length).toBeGreaterThan(first.streets.length);
    expect(both.blocks.length).toBeGreaterThan(first.blocks.length);
  });

  it('throws a RangeError for a side that does not exist', () => {
    // given
    const options = { openSides: ['north'] } as unknown as LayStreetsOptions;

    // when
    const make = () => layStreets(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for a side named twice', () => {
    // given
    const options: LayStreetsOptions = { openSides: ['top', 'top'] };

    // when
    const make = () => layStreets(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for an irregularity above 1', () => {
    // given
    const options: LayStreetsOptions = { irregularity: 1.5 };

    // when
    const make = () => layStreets(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for a block length below 1', () => {
    // given
    const options: LayStreetsOptions = { blockLength: 0 };

    // when
    const make = () => layStreets(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for a lane width below 1', () => {
    // given
    const options: LayStreetsOptions = { laneWidth: { min: 0, max: 1 } };

    // when
    const make = () => layStreets(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for an area larger than the map', () => {
    // given
    const options: LayStreetsOptions = {
      area: { width: { min: 90, max: 90 } },
    };

    // when
    const run = () => lay(options);

    // then
    expect(run).toThrow(RangeError);
  });

  it('leads its main streets to a square placed before it', () => {
    // given
    const options = {};

    // when
    const { rooms, streets } = pipeline(
      grassMap(),
      [placeSquares(options), layStreets()],
      { random: mulberry32(1) },
    );

    // then
    const placed = rooms[0];
    const mains = streets.filter(({ rank }) => rank === 'main');
    expect(mains.length).toBe(4);
    for (const { area } of mains) {
      const besideX =
        area.x + area.width === placed?.x ||
        area.x === (placed?.x ?? 0) + (placed?.width ?? 0);
      const besideY =
        area.y + area.height === placed?.y ||
        area.y === (placed?.y ?? 0) + (placed?.height ?? 0);
      expect(besideX || besideY).toBe(true);
    }
  });

  it('leaves the square as it is', () => {
    // given
    const options = {};

    // when
    const { rooms, streets } = pipeline(
      grassMap(),
      [placeSquares(options), layStreets()],
      { random: mulberry32(1) },
    );

    // then
    const placed = rooms[0];
    for (const { area } of streets) {
      const overlaps =
        placed !== undefined &&
        area.x < placed.x + placed.width &&
        placed.x < area.x + area.width &&
        area.y < placed.y + placed.height &&
        placed.y < area.y + area.height;
      expect(overlaps).toBe(false);
    }
  });

  it('ignores a square outside its area', () => {
    // given
    const left = {
      area: {
        width: { min: 30, max: 30 },
        x: { min: 0, max: 0, anchor: 'left' as const },
      },
    };
    const right = {
      area: {
        width: { min: 30, max: 30 },
        x: { min: 79, max: 79, anchor: 'right' as const },
      },
    };

    // when
    const withSquare = pipeline(
      grassMap(),
      [placeSquares(left), layStreets(right)],
      {
        random: mulberry32(1),
      },
    );

    // then
    const mains = withSquare.streets.filter(({ rank }) => rank === 'main');
    expect(mains.length).toBe(3);
  });

  describe('inside a town wall', () => {
    function walled(options: LayStreetsOptions = {}, seed = 1) {
      return pipeline(
        grassMap(),
        [
          layTownWall(),
          layStreets(options),
          openExits({ at: 'gates', count: { min: 9, max: 9 } }),
        ],
        { random: mulberry32(seed) },
      );
    }

    it('keeps its streets inside the wall, but those through the gates', () => {
      // given
      const options = { throughGates: false };

      // when
      const { streets, townWalls } = walled(options);

      // then
      const interior = townWalls[0]?.interior ?? {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
      };
      for (const { area } of streets) {
        expect(area.x).toBeGreaterThanOrEqual(interior.x);
        expect(area.y).toBeGreaterThanOrEqual(interior.y);
        expect(area.x + area.width).toBeLessThanOrEqual(
          interior.x + interior.width,
        );
        expect(area.y + area.height).toBeLessThanOrEqual(
          interior.y + interior.height,
        );
      }
    });

    it('leads a street on through every gate to the edge of the area', () => {
      for (const seed of [1, 2, 3, 4, 5]) {
        // given
        const options = {};

        // when
        const { grid, streetEnds, townWalls } = walled(options, seed);

        // then
        const gates = townWalls[0]?.gates ?? [];
        expect(streetEnds.map(({ side }) => side).sort()).toEqual(
          gates.map(({ side }) => side).sort(),
        );
        for (const { x, y } of streetEnds) {
          expect(x === 0 || y === 0 || x === 79 || y === 39).toBe(true);
          expect(grid.get(x, y)).toBe(Tile.Road);
        }
      }
    });

    it('joins the streets inside and outside through the opened gates', () => {
      for (const seed of [1, 2, 3, 4, 5]) {
        // given
        const options = {};

        // when
        const { grid } = walled(options, seed);

        // then
        const roads: number[] = [];
        for (let at = 0; at < 80 * 40; ++at) {
          if (grid.get(at % 80, Math.floor(at / 80)) === Tile.Road) {
            roads.push(at);
          }
        }
        const open = new Set(roads);
        const seen = new Set([roads[0]]);
        for (const queue = [roads[0] as number]; queue.length > 0;) {
          const at = queue.pop() as number;
          for (const next of [
            at % 80 > 0 ? at - 1 : -1,
            at % 80 < 79 ? at + 1 : -1,
            at - 80,
            at + 80,
          ]) {
            if (open.has(next) && !seen.has(next)) {
              seen.add(next);
              queue.push(next);
            }
          }
        }
        expect(seen.size).toBe(open.size);
      }
    });

    it('lays no street outside the wall without throughGates', () => {
      // given
      const options = { throughGates: false };

      // when
      const { streetEnds } = walled(options);

      // then
      expect(streetEnds).toEqual([]);
    });

    it('lays a lane along the inside of the wall with wallStreet', () => {
      // given
      const options = { wallStreet: true };

      // when
      const { grid, townWalls } = walled(options);

      // then
      const interior = townWalls[0]?.interior ?? {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
      };
      for (let x = interior.x; x < interior.x + interior.width; ++x) {
        expect(grid.get(x, interior.y)).toBe(Tile.Road);
      }
    });
  });

  it('marks every block as a plot', () => {
    // given
    const options = {};

    // when
    const { blocks, plots } = lay(options);

    // then
    expect(plots).toEqual(blocks.map((area) => ({ kind: 'block', area })));
  });

  it('cuts the plots of an earlier layStreets into smaller ones, which are open', () => {
    // given
    const inner = layStreets({
      area: { plots: ['block'] },
      blockDepth: { min: 2, max: 4 },
      mainWidth: { min: 1, max: 1 },
    });

    // when
    const { plots } = pipeline(grassMap(), [layStreets(), inner], {
      random: mulberry32(1),
    });

    // then
    const outer = lay().blocks.length;
    expect(
      plots.slice(0, outer).every(({ usedBy }) => usedBy === 'layStreets'),
    ).toBe(true);
    expect(plots.length).toBeGreaterThan(outer);
    expect(plots.slice(outer).every(({ usedBy }) => usedBy === undefined)).toBe(
      true,
    );
  });
});
