import type { Range } from '../core/range';

/** Options of the estuary of a stream, where it widens towards the sea. */
export interface EstuaryOptions {
  /** How many tiles before the mouth the stream starts to widen, a `Range` of whole numbers of at least 1. A stream shorter than that widens all the way from its source. Defaults to `{ min: 10, max: 20 }`. */
  length?: Range;
  /** Width of the stream at its mouth in tiles, a `Range` of whole numbers of at least 1. A stream that is wider already keeps its own width. Defaults to `{ min: 8, max: 12 }`. */
  width?: Range;
}
