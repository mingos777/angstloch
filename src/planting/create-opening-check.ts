import type { Area } from '../core/area';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { isFree } from '../pipeline/is-free';
import type { MapState } from '../pipeline/map-state';
import { Reserve } from '../pipeline/reserve';

/** The four steps along edges. */
const SIDES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

/**
 * Makes the check whether a tree on a tile would stand in the way into
 * something: in an opening of a hedge (`openings`), or up to `reach` tiles, 1
 * or 2, straight in front of one, or of a door, an opening onto a floor or a
 * gate, open or not. A wall between the two hides it. The check reads the map
 * as it is when it is called.
 */
export function createOpeningCheck(
  state: MapState,
  reach: 1 | 2,
  openings: readonly Area[] = [],
): (tile: Point) => boolean {
  const { grid, reserved } = state;
  const { width } = grid;
  const inHedge = new Set<number>();
  for (const area of openings) {
    for (let y = area.y; y < area.y + area.height; ++y) {
      for (let x = area.x; x < area.x + area.width; ++x) {
        inHedge.add(y * width + x);
      }
    }
  }
  const isOpening = (x: number, y: number) => {
    if (!grid.inBounds(x, y)) {
      return false;
    }
    const at = y * width + x;
    if (inHedge.has(at)) {
      return true;
    }
    if (isFree(state, x, y)) {
      return false;
    }
    const kind = grid.get(x, y);
    return (
      kind === Tile.Door ||
      kind === Tile.Floor ||
      reserved[at] === Reserve.Openable
    );
  };
  return ({ x, y }) =>
    inHedge.has(y * width + x) ||
    SIDES.some(
      ([dx, dy]) =>
        isOpening(x + dx, y + dy) ||
        (reach === 2 &&
          grid.get(x + dx, y + dy) !== Tile.Wall &&
          isOpening(x + 2 * dx, y + 2 * dy)),
    );
}
