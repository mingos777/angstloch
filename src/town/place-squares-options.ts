import type { Range } from '../core/range';
import type { AreaSpec } from '../pipeline/area-spec';

/** Options of `placeSquares`. */
export interface PlaceSquaresOptions {
  /** The width of a square in whole tiles of at least 1, drawn for each, and cut down to the width of its area. Defaults to `{ min: 10, max: 14 }`. */
  width?: Range;
  /** The height of a square in whole tiles of at least 1, drawn for each, and cut down to the height of its area. Defaults to `{ min: 6, max: 9 }`. */
  height?: Range;
  /** The size of the part of the map each square goes in, near its middle. Defaults to the whole map. A smaller area goes on a random free spot. */
  area?: AreaSpec;
  /** How many squares to place, each in an area of its own, a `Range` of whole numbers of at least 0. One is picked. Defaults to `{ min: 1, max: 1 }`, or to every open plot with `area.plots`. */
  count?: Range;
}
