import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { isFree } from '../pipeline/is-free';
import type { MapState } from '../pipeline/map-state';
import { Reserve } from '../pipeline/reserve';

/** The tiles a crop keeps its distance from, whether or not they are reserved. */
const BUILT: ReadonlySet<number> = new Set([Tile.Wall, Tile.Floor, Tile.Door]);

/**
 * Makes the check whether a tile is at least `clearance` tiles clear of every
 * building, wall and square, diagonals included: of everything reserved, and of
 * every wall, floor and door that is not the ground of the map itself. Roads,
 * water and hedges do not count. The check holds for the map as it is now.
 */
export function createClearanceCheck(
  state: MapState,
  clearance: number,
): (tile: Point) => boolean {
  const { grid, reserved } = state;
  const { width, height } = grid;
  const near = new Uint8Array(width * height);
  for (let y = 0; clearance > 0 && y < height; ++y) {
    for (let x = 0; x < width; ++x) {
      if (
        isFree(state, x, y) ||
        (reserved[y * width + x] === Reserve.None && !BUILT.has(grid.get(x, y)))
      ) {
        continue;
      }
      const [left, right] = [
        Math.max(0, x - clearance),
        Math.min(width, x + clearance + 1),
      ];
      const bottom = Math.min(height, y + clearance + 1);
      for (let row = Math.max(0, y - clearance); row < bottom; ++row) {
        near.fill(1, row * width + left, row * width + right);
      }
    }
  }
  return ({ x, y }) => near[y * width + x] !== 1;
}
