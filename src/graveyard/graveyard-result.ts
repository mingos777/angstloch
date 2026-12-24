import type { Area } from '../core/area';
import type { Grid } from '../core/grid';
import type { Point } from '../core/point';
import type { PipelineFailure } from '../pipeline/pipeline-failure';
import type { Plot } from '../pipeline/plot';
import type { Avenue } from '../planting/avenue';
import type { Hedge } from '../planting/hedge';
import type { Exit } from '../rooms/exit';
import type { Room } from '../rooms/room';
import type { RoomShape } from '../rooms/room-shape';
import type { Street } from '../rooms/street';
import type { TownWall } from '../rooms/town-wall';
import type { StreetEnd } from '../town/street-end';

export interface GraveyardResult {
  /** The generated map. */
  grid: Grid;
  /** The outer wall, with its gates. Absent with `wall: false`. */
  wall?: TownWall;
  /** Every path, main paths and lanes, as `layStreets` lays them. */
  streets: Street[];
  /** The blocks between the paths. */
  blocks: Area[];
  /** Where the paths leave the map: off the open sides, and through the gates with `paths.throughGates`. */
  streetEnds: StreetEnd[];
  /** The ground the steps marked for later use, by `kind`: every block (`'block'`) and the ground inside the hedges (`'garden'`). They are listed whatever was laid on them. */
  plots: Plot[];
  /** The rows of trees, one entry for each path that got any. Empty with `avenues: false`. */
  avenues: Avenue[];
  /** The hedges of the blocks, one entry for each block that got any. Empty with `hedges: false`. */
  hedges: Hedge[];
  /** The middle of the outer face of every opened gate. Empty without a wall, or with `gates: false`. */
  exits: Point[];
  /** The tombs, of kind `'tomb'`, and the templates, of kind `'room'`. */
  rooms: Room[];
  /** The shapes of the rooms, in the same order. */
  roomShapes: RoomShape[];
  /** The doors of the tombs and the templates. */
  roomExits: Exit[];
  /** Where every grave is, those inside the tombs first. */
  graves: Point[];
  /** How many times the graveyard was built, 1 or more: a map is built again when a step throws, up to 3 in all. */
  attempts: number;
  /** One entry per failed attempt, also when a later attempt succeeded. */
  failures: PipelineFailure[];
}
