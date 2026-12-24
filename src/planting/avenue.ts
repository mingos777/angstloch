import type { Point } from '../core/point';
import type { Road } from '../roads/road';
import type { Street } from '../rooms/street';

/** The trees along one road, as `layAvenues` planted them. */
export interface Avenue {
  /** The road they stand along: one of `streets` or of `roads`. */
  road: Street | Road;
  /** Whether they stand beside the road or on its outer tiles. */
  on: 'verge' | 'road';
  /** How many tiles of ground lie between the road and the trees, 0 on the road itself. */
  setback: number;
  /** The tiles of the trees. */
  trees: Point[];
}
