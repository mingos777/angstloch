import type { Area } from '../core/area';
import type { Point } from '../core/point';
import type { BuildingSide } from './building-side';

/** A building of `placeBuildings`: the group of its rooms. */
export interface BuildingGroup {
  kind: 'building';
  /** The box of the building, its outer walls included. A wall it shares with the next building of a row is in both footprints. */
  footprint: Area;
  /** The ids of its rooms, in `rooms`. */
  rooms: number[];
  /** Its doors in the outer walls, the front door first. */
  doors: Point[];
  /** The side of the building its front door is in, the side that faces the road. */
  front: BuildingSide;
}
