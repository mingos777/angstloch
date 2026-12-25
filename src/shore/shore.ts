import type { Point } from '../core/point';

/** The sea along one side of a map. */
export interface Shore {
  /** The side the sea is on, in degrees clockwise from east: 0 is the right, 90 the bottom, 180 the left, 270 the top, and the angles in between put it in a corner. */
  angle: number;
  /** The waterline: the tiles of the sea that touch the land, corners included, from border to border, with the sea on the left hand of a walker. Each is next to the one before it, edge to edge, and one in a narrow inlet may be listed twice. Empty when the map is too small for both sea and land. */
  coast: Point[];
  /** The tiles of the beach as it was laid, row by row. A stream that runs into the sea has since covered some of them. */
  sand: Point[];
}
