import type { Area } from '../core/area';
import type { Grid } from '../core/grid';
import type { Point } from '../core/point';
import type { PipelineFailure } from '../pipeline/pipeline-failure';
import type { Plot } from '../pipeline/plot';
import type { Avenue } from '../planting/avenue';
import type { Hedge } from '../planting/hedge';
import type { Exit } from '../rooms/exit';
import type { Room } from '../rooms/room';
import type { RoomGroup } from '../rooms/room-group';
import type { RoomShape } from '../rooms/room-shape';
import type { TownWall } from '../rooms/town-wall';
import type { Street } from '../rooms/street';
import type { StreetEnd } from './street-end';

export interface TownResult {
  /** The generated map. */
  grid: Grid;
  /** The town wall, with its gates. Absent with `wall: false`. */
  wall?: TownWall;
  /** Every street, main streets and lanes, and the streets out through the gates. */
  streets: Street[];
  /** The blocks between the streets. */
  blocks: Area[];
  /** Where the streets leave the map: through the gates, and off the open sides. */
  streetEnds: StreetEnd[];
  /** The ground the steps marked for later use, by `kind`: every block (`'block'`), the ground inside the hedges (`'garden'`) and the lots left empty with `buildings.fill` below 1 (`'lot'`). A block is listed whatever was built on it. */
  plots: Plot[];
  /** The rows of trees, one entry for each street that got any. Empty without `avenues`. */
  avenues: Avenue[];
  /** The hedges of the blocks, one entry for each block that got any. Empty without `hedges`. */
  hedges: Hedge[];
  /** The middle of the outer face of every opened gate. Empty without a wall, or with `gates: false`. */
  exits: Point[];
  /** The rooms: the square first, when there is one, of kind `'square'`, then the rooms of the buildings, of kind `'buildingRoom'`. */
  rooms: Room[];
  /** The shapes of the rooms, in the same order. */
  roomShapes: RoomShape[];
  /** The doors of the buildings and the openings of their inner walls. */
  roomExits: Exit[];
  /** One `'building'` group for each building. */
  roomGroups: RoomGroup[];
  /** How many times the town was built, 1 or more: a map is built again when a step throws, up to 3 in all. */
  attempts: number;
  /** One entry per failed attempt, also when a later attempt succeeded. */
  failures: PipelineFailure[];
}
