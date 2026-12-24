import type { Point } from '../core/point';
import type { MapState } from '../pipeline/map-state';
import { createOpeningCheck } from '../planting/create-opening-check';
import type { Hedge } from '../planting/hedge';
import { isObstacle } from './is-obstacle';

/**
 * Makes the check whether something may stand on a tile: no obstacle (see
 * `isObstacle`), hedge or edge of the map lies within `reach` tiles of it,
 * corners included, and it is not in an opening of a hedge, nor within 2 tiles
 * straight in front of one, of a door or of a gate. The check reads the map as
 * it is when it is called.
 */
export function createClearCheck(
  state: MapState,
  hedges: readonly Hedge[],
): (tile: Point, reach: number) => boolean {
  const { grid } = state;
  const { width } = grid;
  const hedged = new Set(
    hedges.flatMap(({ tiles }) => tiles.map(({ x, y }) => y * width + x)),
  );
  const blocksOpening = createOpeningCheck(
    state,
    2,
    hedges.flatMap(({ openings, splitOpening }) =>
      splitOpening ? [...openings, splitOpening] : openings,
    ),
  );
  return ({ x, y }, reach) => {
    for (let ny = y - reach; ny <= y + reach; ++ny) {
      for (let nx = x - reach; nx <= x + reach; ++nx) {
        if (
          !grid.inBounds(nx, ny) ||
          isObstacle(state, nx, ny) ||
          hedged.has(ny * width + nx)
        ) {
          return false;
        }
      }
    }
    return !blocksOpening({ x, y });
  };
}
