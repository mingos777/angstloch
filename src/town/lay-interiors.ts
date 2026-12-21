import type { Area } from '../core/area';
import { pickRandom } from '../core/pick-random';
import type { Point } from '../core/point';
import { randomInt } from '../core/random-int';
import type { Random } from '../core/random';
import type { Range } from '../core/range';
import { Tile } from '../core/tile';
import type { MapState } from '../pipeline/map-state';
import { stampTile } from '../pipeline/stamp-tile';
import type { LaidBuilding } from './lay-buildings';

/** The settings of `layInteriors`, from the options of `placeBuildings`. */
export interface InteriorSettings {
  roomSize: Range;
  doorChance: number;
}

/**
 * Splits the buildings into rooms with single inner walls, changing the map
 * and the buildings' `rooms` and `openings` in place. A room is split while
 * a side of its floor is longer than `roomSize.max`: by a wall across the
 * longer side, or across the other one where that has no room, never leaving
 * a side shorter than `roomSize.min`, and never against a door or an opening
 * in the walls round it, so every doorway keeps floor on both sides. Each
 * inner wall gets one opening, a `Door` by the chance `doorChance` or else
 * plain `Floor`, so the rooms of a building are always joined. Call it before
 * any door is added but the front door.
 */
export function layInteriors(
  state: MapState,
  random: Random,
  buildings: readonly LaidBuilding[],
  settings: InteriorSettings,
): void {
  const { grid } = state;
  const { min, max } = settings.roomSize;

  // a template keeps the rooms it was drawn with
  for (const building of buildings.filter(({ template }) => !template)) {
    const leaves: Area[] = [];
    const walls: { position: Point; door: boolean; sides: [Point, Point] }[] =
      [];

    /** Where a wall across `box` may stand, `vertical` for a wall down a column: its column or row, with room on both sides and no doorway at either end. */
    const spots = (box: Area, vertical: boolean): number[] => {
      const [start, length] = vertical
        ? [box.x, box.width]
        : [box.y, box.height];
      const found: number[] = [];
      for (let at = start + min; at <= start + length - 1 - min; ++at) {
        const ends: Point[] = vertical
          ? [
              { x: at, y: box.y - 1 },
              { x: at, y: box.y + box.height },
            ]
          : [
              { x: box.x - 1, y: at },
              { x: box.x + box.width, y: at },
            ];
        if (ends.every(({ x, y }) => grid.get(x, y) === Tile.Wall)) {
          found.push(at);
        }
      }
      return found;
    };

    const split = (box: Area): void => {
      const long = Math.max(box.width, box.height);
      if (long <= max) {
        leaves.push(box);
        return;
      }
      const vertical =
        box.width === box.height ? random() < 0.5 : box.width > box.height;
      const ways = [vertical, !vertical].filter(
        (way) => (way ? box.width : box.height) > max,
      );
      for (const way of ways) {
        const found = spots(box, way);
        if (found.length === 0) {
          continue;
        }
        const at = pickRandom(random, found);
        const across = way
          ? randomInt(random, box.y, box.y + box.height - 1)
          : randomInt(random, box.x, box.x + box.width - 1);
        const door = random() < settings.doorChance;
        for (let i = 0; i < (way ? box.height : box.width); ++i) {
          const [x, y] = way ? [at, box.y + i] : [box.x + i, at];
          const opening = way ? y === across : x === across;
          stampTile(
            state,
            x,
            y,
            opening ? (door ? Tile.Door : Tile.Floor) : Tile.Wall,
          );
        }
        const position = way ? { x: at, y: across } : { x: across, y: at };
        walls.push({
          position,
          door,
          sides: way
            ? [
                { x: at - 1, y: across },
                { x: at + 1, y: across },
              ]
            : [
                { x: across, y: at - 1 },
                { x: across, y: at + 1 },
              ],
        });
        if (way) {
          split({ ...box, width: at - box.x });
          split({ ...box, x: at + 1, width: box.x + box.width - at - 1 });
        } else {
          split({ ...box, height: at - box.y });
          split({ ...box, y: at + 1, height: box.y + box.height - at - 1 });
        }
        return;
      }
      leaves.push(box);
    };

    for (const room of building.rooms) {
      split(room);
    }
    const roomOf = ({ x, y }: Point) =>
      leaves.findIndex(
        (box) =>
          x >= box.x &&
          y >= box.y &&
          x < box.x + box.width &&
          y < box.y + box.height,
      );
    building.rooms = leaves;
    building.openings = walls.map(({ position, door, sides }) => ({
      position,
      door,
      rooms: [roomOf(sides[0]), roomOf(sides[1])],
    }));
  }
}
