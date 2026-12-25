import type { Point } from '../core/point';
import { traceTiles } from '../roads/trace-tiles';
import { bendToNearest } from './bend-to-nearest';
import { headingAt } from './heading-at';

/**
 * Traces the line through the shallows that joins the mouth of a stream, the
 * last of its `points`, to the deep sea. It goes on the way the stream runs and
 * bends evenly to meet the deep water at a right angle. Where no such curve
 * stays in the sea, it is the straight line to the nearest deep tile that one
 * reaches. Empty when there is none. `sea` has a byte per tile, 1 for the sea.
 */
export function traceMouthLine(
  points: readonly Point[],
  sea: Uint8Array,
  mapWidth: number,
  isDeepSea: (at: number) => boolean,
): Point[] {
  const mouth = points.at(-1);
  if (!mouth) {
    return [];
  }
  const isTarget = (at: number) => sea[at] === 1 && isDeepSea(at);
  const staysInSea = (tiles: readonly Point[]) =>
    tiles.every(({ x, y }) => sea[y * mapWidth + x] === 1);

  let straight: Point[] = [];
  let away = Infinity;
  for (let at = 0; at < sea.length; ++at) {
    const tile = { x: at % mapWidth, y: Math.floor(at / mapWidth) };
    const distance = Math.hypot(tile.x - mouth.x, tile.y - mouth.y);
    if (distance < away && isTarget(at)) {
      const tiles = traceTiles(mouth, tile);
      if (staysInSea(tiles)) {
        straight = tiles;
        away = distance;
      }
    }
  }
  const heading = headingAt(points, points.length - 1);
  if (straight.length === 0 || heading === undefined) {
    return straight;
  }
  return (
    bendToNearest({
      from: mouth,
      heading,
      away,
      mapWidth,
      mapHeight: sea.length / mapWidth,
      isTarget,
      accepts: staysInSea,
    }) ?? straight
  );
}
