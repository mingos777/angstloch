import type { Area } from '../core/area';
import type { TownSide } from './town-side';

/** A gate of a town wall of `layTownWall`. */
export interface TownGate {
  /** The side of the wall it is in. */
  side: TownSide;
  /** Its tiles: as wide as the gate along the wall, and as deep as the wall. They stay wall, reserved `Openable`, until `openExits` with `at: 'gates'` opens them. */
  area: Area;
}
