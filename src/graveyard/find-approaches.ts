import { DIRECTIONS } from '../core/directions';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { isFree } from '../pipeline/is-free';
import type { MapState } from '../pipeline/map-state';
import type { PlacedRooms } from './placed-rooms';

/** The open ground between the front door of every building, the first exit of its room, and the path it faces: the shortest way straight out of the door over free ground that ends on a `Road`, if there is one. */
export function findApproaches(
  state: MapState,
  { rooms, roomExits }: Pick<PlacedRooms, 'rooms' | 'roomExits'>,
): Point[] {
  const { grid } = state;
  return rooms.flatMap(({ exits: [first = -1] }) => {
    const door = roomExits[first]?.position;
    if (!door) {
      return [];
    }
    const ways = DIRECTIONS.flatMap((out): Point[][] => {
      const way: Point[] = [];
      let at = { x: door.x + out.x, y: door.y + out.y };
      while (isFree(state, at.x, at.y)) {
        way.push(at);
        at = { x: at.x + out.x, y: at.y + out.y };
      }
      return grid.get(at.x, at.y) === Tile.Road ? [way] : [];
    });
    return ways.sort((a, b) => a.length - b.length)[0] ?? [];
  });
}
