import type { Point } from '../core/point';

/** A tile beside or on the edge of a road where a tree may stand, and how far along the road it is. */
export interface AvenueSpot extends Point {
  /** The tile of the road's length it is beside, from 0. */
  along: number;
}

/** A road as `layAvenues` sees it: its length and the spots along each side of it. */
export interface AvenueRows {
  /** Its length in tiles. */
  length: number;
  /** The spots along its two sides, in no order. */
  sides: [AvenueSpot[], AvenueSpot[]];
}
