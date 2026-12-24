import { Tile } from '../core/tile';
import type { MapState } from '../pipeline/map-state';
import { Reserve } from '../pipeline/reserve';

/** Whether a tile is a wall, a building or another reserved thing that the rows of a graveyard go round. A road never is, reserved or not. */
export function isObstacle(state: MapState, x: number, y: number): boolean {
  const { grid, reserved } = state;
  const tile = grid.get(x, y);
  return (
    tile !== Tile.Road &&
    (tile === Tile.Wall ||
      tile === Tile.Stone ||
      reserved[y * grid.width + x] !== Reserve.None)
  );
}
