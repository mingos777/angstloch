import type { Area } from '../core/area';
import type { Grid } from '../core/grid';
import type { Point } from '../core/point';
import type { PipelineFailure } from '../pipeline/pipeline-failure';
import type { Plot } from '../pipeline/plot';
import type { Hedge } from '../planting/hedge';
import type { Road } from '../roads/road';
import type { Exit } from '../rooms/exit';
import type { Room } from '../rooms/room';
import type { RoomGroup } from '../rooms/room-group';
import type { RoomShape } from '../rooms/room-shape';
import type { Street } from '../rooms/street';
import type { StreetEnd } from '../town/street-end';

export interface FarmlandResult {
  /** The generated map. */
  grid: Grid;
  /** Every lane, main and side, as `layStreets` lays them. Empty with `lanes: false`. */
  streets: Street[];
  /** The fields between the lanes. Empty with `lanes: false`. */
  blocks: Area[];
  /** Where the lanes leave the map. Empty with `lanes: false`. */
  streetEnds: StreetEnd[];
  /** The hedges of the fields, one entry for each field that got any. Empty with `hedges: false` or `lanes: false`. */
  hedges: Hedge[];
  /** The ground the steps marked for later use, by `kind`: every field (`'block'`), the ground inside the hedges (`'garden'`), and the lots `buildings.fill` left empty (`'lot'`). `usedBy` names the step that took one (`'placeSquares'`, `'plantOrchard'`, `'plantVineyard'`), and is absent on the fields left as grass. */
  plots: Plot[];
  /** The farmyard, of kind `'square'`, and the rooms of the buildings, of kind `'buildingRoom'`. */
  rooms: Room[];
  /** The shapes of the rooms, in the same order. */
  roomShapes: RoomShape[];
  /** The doors of the buildings, and the openings between their rooms. */
  roomExits: Exit[];
  /** The buildings, each a group of kind `'building'`. */
  roomGroups: RoomGroup[];
  /** The tracks from the yard. Empty without a `track`. */
  roads: Road[];
  /** Where the tracks reach the edge of the map. The lanes end at `streetEnds`. Empty without a `track`. */
  exits: Point[];
  /** How many times the farmland was built, 1 or more: a map is built again when a step throws, up to 3 in all. */
  attempts: number;
  /** One entry per failed attempt, also when a later attempt succeeded. */
  failures: PipelineFailure[];
}
