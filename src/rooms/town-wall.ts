import type { Area } from '../core/area';
import type { TownGate } from './town-gate';
import type { TownSide } from './town-side';

/** A town wall of `layTownWall`. */
export interface TownWall {
  /** The rectangle the wall runs round: its outer edge on the walled sides, and the edge of the step's area on the others. */
  area: Area;
  /** The ground inside the wall: `area` without the wall. */
  interior: Area;
  /** The sides that have a wall. */
  sides: TownSide[];
  /** How thick the wall is, in tiles. */
  thickness: number;
  /** Its gates, side by side in the order top, right, bottom, left. */
  gates: TownGate[];
}
