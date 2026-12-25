import type { Range } from '../core/range';

/** The cross paths of a vineyard: breaks through all of its rows at intervals, in line with each other. */
export interface CrossPaths {
  /** How many tiles of a row stand between two breaks, a `Range` of whole numbers of at least 1. One is drawn for each field. A row that is no longer than that has none. Defaults to `{ min: 12, max: 18 }`. */
  spacing?: Range;
  /** How many tiles wide a break is, a `Range` of whole numbers of at least 1. One is drawn for each field. Defaults to `{ min: 1, max: 1 }`. */
  width?: Range;
}
