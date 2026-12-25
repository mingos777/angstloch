import type { Range } from '../core/range';

/** Options of the delta of a stream, where it splits into distributaries on its way to the sea. */
export interface DeltaOptions {
  /** How many mouths the delta has, the main stream's own included, a `Range` of whole numbers of at least 1 (1 does not split). Fewer are made when they do not fit with land between them. Defaults to `{ min: 2, max: 4 }`. */
  branches?: Range;
  /** How many tiles before the mouth the stream splits, a `Range` of whole numbers of at least 1. On a shorter stream the split is moved down to keep a part of it whole. Defaults to `{ min: 15, max: 25 }`. */
  length?: Range;
}
