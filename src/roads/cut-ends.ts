import type { Point } from '../core/point';

/** Which ends of a centerline were cut off at the blocked tiles of the map, and so lead nowhere further. */
export interface CutEnds {
  start: boolean;
  end: boolean;
  /** The tile where the road is attached to one that is there already, which it must not be taken back beyond. */
  attached?: Point;
}
