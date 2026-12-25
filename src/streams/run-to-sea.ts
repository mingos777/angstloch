import type { Point } from '../core/point';
import { endAtSea } from './end-at-sea';

/**
 * Cuts the centerline of a stream of the given `width` to the part on land that
 * passes through `origin`, a tile of it on land, and makes it run into the sea.
 * `sea` has a byte per tile, 1 for the sea.
 *
 * - The stream ends where it first meets the sea downstream of the origin,
 *   which it does as soon as its water comes near it (see `endAtSea`).
 * - When the sea is upstream only, the stream is turned round, so that it still
 *   runs from the land to the sea.
 * - When the sea is both ways, the stream rises at the origin.
 * - When it is neither way, the stream stays as it is.
 */
export function runToSea(
  points: Point[],
  origin: Point,
  sea: Uint8Array,
  mapWidth: number,
  width: number,
): Point[] {
  const at = Math.max(
    0,
    points.findIndex(({ x, y }) => x === origin.x && y === origin.y),
  );
  const down = endAtSea(points.slice(at), sea, mapWidth, width);
  const up = endAtSea(points.slice(0, at + 1).reverse(), sea, mapWidth, width);
  if (!up) {
    return down ? [...points.slice(0, at), ...down] : points;
  }
  return down ?? [...points.slice(at + 1).reverse(), ...up];
}
