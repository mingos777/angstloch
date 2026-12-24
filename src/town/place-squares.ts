import type { Point } from '../core/point';
import { assertRange } from '../core/assert-range';
import { randomInt } from '../core/random-int';
import { Tile } from '../core/tile';
import { assertAreaSpec } from '../pipeline/assert-area-spec';
import type { MapStep } from '../pipeline/map-step';
import { placeAreas } from '../pipeline/place-areas';
import { Reserve } from '../pipeline/reserve';
import { reserveTile } from '../pipeline/reserve-tile';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { addFeatureRoom } from '../rooms/add-feature-room';
import type { Room } from '../rooms/room';
import type { RoomShape } from '../rooms/room-shape';
import type { PlaceSquaresOptions } from './place-squares-options';

/** What `placeSquares` uses and adds. */
export interface PlacedSquares {
  rooms: Room[];
  roomShapes: RoomShape[];
}

/**
 * A step that places the market squares of a town: a rectangle of `Road`
 * near the middle of its area, moved off the middle at random by up to a
 * quarter of the room round it. It paints over every tile that is not
 * reserved, and reserves those tiles `Solid`, so no later step builds
 * on it or lays a street through it. `layStreets` leads its main streets to
 * the square in its area, and `placeBuildings` builds round it, since its
 * tiles are road.
 *
 * Every square is a room of kind `'square'` in `rooms`, a feature, which is
 * joined anywhere on its boundary like a hall, with its shape in
 * `roomShapes`, of no group. It appends both to those of the steps before
 * it, with ids that follow on. Throws a `RangeError` at once for a bad
 * option.
 */
export function placeSquares(
  options: PlaceSquaresOptions = {},
): MapStep<Partial<PlacedSquares>, PlacedSquares> {
  const {
    width = { min: 10, max: 14 },
    height = { min: 6, max: 9 },
    area = {},
    count,
  } = options;
  assertRange('width', width, 1);
  assertRange('height', height, 1);
  if (count) {
    assertRange('count', count, 0);
  }

  return step<Partial<PlacedSquares>, PlacedSquares>(
    'placeSquares',
    {
      adds: ['rooms', 'roomShapes'],
      validate: (state) => {
        assertAreaSpec(area, count, state.grid.width, state.grid.height);
      },
    },
    (state, { random }) => {
      const added = {
        rooms: [...(state.rooms ?? [])],
        roomShapes: [...(state.roomShapes ?? [])],
        roomGroups: [],
      };
      for (const box of placeAreas(state, random, area, count, {
        step: 'placeSquares',
      })) {
        const w = Math.min(randomInt(random, width.min, width.max), box.width);
        const h = Math.min(
          randomInt(random, height.min, height.max),
          box.height,
        );
        // near the middle, by up to a quarter of the room on each side
        const place = (start: number, room: number) => {
          const drift = Math.floor(room / 4);
          return (
            start + Math.floor(room / 2) + randomInt(random, -drift, drift)
          );
        };
        const x = place(box.x, box.width - w);
        const y = place(box.y, box.height - h);
        const tiles: Point[] = [];
        for (let ty = y; ty < y + h; ++ty) {
          for (let tx = x; tx < x + w; ++tx) {
            if (state.reserved[ty * state.grid.width + tx] === Reserve.None) {
              stampTile(state, tx, ty, Tile.Road);
              reserveTile(state, tx, ty, Reserve.Solid);
              tiles.push({ x: tx, y: ty });
            }
          }
        }
        addFeatureRoom(added, 'square', undefined, tiles, {
          x,
          y,
          width: w,
          height: h,
        });
      }
      return { rooms: added.rooms, roomShapes: added.roomShapes };
    },
  );
}
