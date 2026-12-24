import type { Area } from '../core/area';
import type { Point } from '../core/point';

/** The hedges of one block, as `layHedges` laid them. */
export interface Hedge {
  /** The block they are in, one of `blocks`. */
  block: Area;
  /** Whether a hedge runs round the block. If not, one only runs across it. */
  around: boolean;
  /** The tiles of the hedges, and of whatever stood in their line already, such as the trees of an avenue they join. A hedge that two blocks share is listed with one of them. */
  tiles: Point[];
  /** The ground inside the hedges: one rectangle, or two when a hedge runs across the block. */
  sections: Area[];
  /** The openings from the streets into the block, each the tiles of the hedge left out. Empty when no hedge runs round it. */
  openings: Area[];
  /** The opening in the hedge across the block, from one section to the other, if there is one. */
  splitOpening?: Area;
}
