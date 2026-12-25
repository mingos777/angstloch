import type { Point } from '../core/point';
import { isFree } from '../pipeline/is-free';
import type { MapState } from '../pipeline/map-state';
import { createOpeningCheck } from './create-opening-check';
import type { Hedge } from './hedge';
import { listHedgeOpenings } from './list-hedge-openings';

/**
 * Makes the check whether an orchard or a vineyard may plant a tile: it is free,
 * not in an opening of a hedge, and not within 2 tiles straight in front of one,
 * of a door or of a gate. The check reads the map as it is when it is called, so
 * find every place to plant before planting any.
 */
export function createGroundCheck(
  state: MapState & { hedges?: Hedge[] },
): (tile: Point) => boolean {
  const blocksOpening = createOpeningCheck(
    state,
    2,
    listHedgeOpenings(state.hedges),
  );
  return (tile) => isFree(state, tile.x, tile.y) && !blocksOpening(tile);
}
