import type { Exit } from '../rooms/exit';
import type { Room } from '../rooms/room';
import type { RoomShape } from '../rooms/room-shape';

/** The rooms of a map, as the steps that place them add them. */
export interface PlacedRooms {
  rooms: Room[];
  roomShapes: RoomShape[];
  roomExits: Exit[];
}
