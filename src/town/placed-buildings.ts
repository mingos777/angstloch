import type { Plot } from '../pipeline/plot';
import type { Exit } from '../rooms/exit';
import type { Room } from '../rooms/room';
import type { RoomGroup } from '../rooms/room-group';
import type { RoomShape } from '../rooms/room-shape';

/** The extras that `placeBuildings` uses and adds. */
export interface PlacedBuildings {
  rooms: Room[];
  roomShapes: RoomShape[];
  roomExits: Exit[];
  roomGroups: RoomGroup[];
  /** The plots of ground, those of the steps before first: each empty lot is one, of kind `'lot'`. */
  plots: Plot[];
}
