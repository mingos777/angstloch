import { describe, expect, it } from 'vitest';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import { reserveTile } from '../pipeline/reserve-tile';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { isFeatureRoom } from '../rooms/is-feature-room';
import { TemplateCell } from '../rooms/templates/template-cell';
import { mulberry32 } from '../test-helpers/mulberry32';
import { placeSquares } from './place-squares';
import type { PlaceSquaresOptions } from './place-squares-options';

const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);

const grassMap = () => emptyMap({ width: 80, height: 40, tile: Tile.Grass });

function place(options: PlaceSquaresOptions = {}, seed = 1) {
  return pipeline(grassMap(), [placeSquares(options)], {
    random: mulberry32(seed),
  });
}

describe('placeSquares', () => {
  it('paves a square of road within the drawn size', () => {
    for (const seed of SEEDS) {
      // given
      const options = {
        width: { min: 8, max: 10 },
        height: { min: 5, max: 6 },
      };

      // when
      const { grid, rooms } = place(options, seed);

      // then
      const [square] = rooms;
      expect(rooms.length).toBe(1);
      expect(square?.width).toBeGreaterThanOrEqual(8);
      expect(square?.width).toBeLessThanOrEqual(10);
      expect(square?.height).toBeGreaterThanOrEqual(5);
      expect(square?.height).toBeLessThanOrEqual(6);
      let roads = 0;
      for (let y = 0; y < grid.height; ++y) {
        for (let x = 0; x < grid.width; ++x) {
          roads += grid.get(x, y) === Tile.Road ? 1 : 0;
        }
      }
      expect(roads).toBe((square?.width ?? 0) * (square?.height ?? 0));
    }
  });

  it('puts the square near the middle of its area', () => {
    for (const seed of SEEDS) {
      // given
      const options = {
        width: { min: 12, max: 12 },
        height: { min: 8, max: 8 },
      };

      // when
      const { rooms } = place(options, seed);

      // then
      const square = rooms[0];
      // a quarter of the room round it on each side: 68 / 4 and 32 / 4
      expect(Math.abs((square?.x ?? 0) - 34)).toBeLessThanOrEqual(17);
      expect(Math.abs((square?.y ?? 0) - 16)).toBeLessThanOrEqual(8);
    }
  });

  it('reserves every tile of the square', () => {
    // given
    const options = {};

    // when
    const { reserved, rooms } = place(options);

    // then
    const square = rooms[0];
    for (
      let y = square?.y ?? 0;
      y < (square?.y ?? 0) + (square?.height ?? 0);
      ++y
    ) {
      for (
        let x = square?.x ?? 0;
        x < (square?.x ?? 0) + (square?.width ?? 0);
        ++x
      ) {
        expect(reserved[y * 80 + x]).toBe(Reserve.Solid);
      }
    }
  });

  it('lists the square as a feature room of kind square, of no group, with its floor as its shape', () => {
    // given
    const options = {};

    // when
    const { rooms, roomShapes } = place(options);

    // then
    const [square] = rooms;
    expect(square?.kind).toBe('square');
    expect(square && isFeatureRoom(square)).toBe(true);
    expect(square?.group).toBeUndefined();
    expect(
      roomShapes[0]?.cells.flat().every((cell) => cell === TemplateCell.Floor),
    ).toBe(true);
  });

  it('places a square in each area', () => {
    // given
    const options = {
      area: { width: { min: 30, max: 30 }, height: { min: 18, max: 18 } },
      count: { min: 2, max: 2 },
      width: { min: 6, max: 6 },
      height: { min: 4, max: 4 },
    };

    // when
    const { rooms } = place(options);

    // then
    expect(rooms.map(({ id, kind }) => [id, kind])).toEqual([
      [0, 'square'],
      [1, 'square'],
    ]);
  });

  it('cuts a square down to its area', () => {
    // given
    const options = {
      area: { width: { min: 8, max: 8 }, height: { min: 5, max: 5 } },
      width: { min: 20, max: 20 },
    };

    // when
    const { rooms } = place(options);

    // then
    expect(rooms[0]?.width).toBe(8);
    expect(rooms[0]?.height).toBe(5);
  });

  it('throws a RangeError for a width below 1', () => {
    // given
    const options = { width: { min: 0, max: 4 } };

    // when
    const make = () => placeSquares(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for a negative count', () => {
    // given
    const options = { count: { min: -1, max: 1 } };

    // when
    const make = () => placeSquares(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('leaves the tiles that were reserved before out of the shape', () => {
    // given
    const wall = step('wall', {}, (state) => {
      for (let x = 0; x < state.grid.width; ++x) {
        stampTile(state, x, 20, Tile.Wall);
        reserveTile(state, x, 20, Reserve.Solid);
      }
      return {};
    });
    const square = placeSquares({ height: { min: 40, max: 40 } });

    // when
    const { roomShapes } = pipeline(grassMap(), [wall, square], {
      random: mulberry32(1),
    });

    // then
    const cells = roomShapes[0]?.cells;
    expect(cells?.[19]?.every((c) => c === TemplateCell.Floor)).toBe(true);
    expect(cells?.[20]?.every((c) => c === TemplateCell.Unused)).toBe(true);
  });
});
