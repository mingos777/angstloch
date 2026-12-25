import type { Point } from '../core/point';

/**
 * Cuts the centerline of a stream to the part on land that passes through
 * `origin`, a tile of it on land, and makes it run into the sea. `sea` has a
 * byte per tile, 1 for the sea.
 *
 * - The stream ends at the first tile of the sea downstream of the origin.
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
): Point[] {
  const isSea = ({ x, y }: Point) => sea[y * mapWidth + x] === 1;
  const at = Math.max(
    0,
    points.findIndex(({ x, y }) => x === origin.x && y === origin.y),
  );
  const mouth = points.findIndex((tile, index) => index > at && isSea(tile));
  const above = points.map(isSea).lastIndexOf(true, at);
  if (above === -1) {
    return mouth === -1 ? points : points.slice(0, mouth + 1);
  }
  return mouth === -1
    ? points.slice(above).reverse()
    : points.slice(at, mouth + 1);
}
