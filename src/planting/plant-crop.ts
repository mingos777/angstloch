import type { Point } from '../core/point';
import type { TileValue } from '../core/tile-value';
import type { MapState } from '../pipeline/map-state';
import { stampTile } from '../pipeline/stamp-tile';

/** Plants a tree or a vine of a field on a tile, as ground cover: a later step may clear it from its verge, or build over it. */
export function plantCrop(
  state: Pick<MapState, 'grid' | 'prunable'>,
  { x, y }: Point,
  tile: TileValue,
): void {
  stampTile(state, x, y, tile);
  state.prunable[y * state.grid.width + x] = 1;
}
