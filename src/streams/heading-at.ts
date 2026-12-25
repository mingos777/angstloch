import type { Point } from '../core/point';

/** How many tiles back tell which way a stream runs: enough to see past the steps of a slanted line of tiles. */
const SPAN = 5;

/** Which way a path of tiles runs where it reaches the point at `index`, in radians, or `undefined` for a path with no direction there. */
export function headingAt(
  points: readonly Point[],
  index: number,
): number | undefined {
  const tile = points[index];
  const back = points[Math.max(0, index - SPAN)];
  return !tile || !back || (tile.x === back.x && tile.y === back.y)
    ? undefined
    : Math.atan2(tile.y - back.y, tile.x - back.x);
}
