import type { Point } from '../core/point';
import { joinTiles } from '../roads/join-tiles';
import { bendToNearest } from './bend-to-nearest';
import { headingAt } from './heading-at';
import { seaReach } from './sea-reach';

/**
 * Ends the centerline of a stream, followed from its first point, where it
 * meets the sea, or returns `undefined` when it never does. The last point is a
 * tile of the sea and the only one. `sea` has a byte per tile, 1 for the sea.
 *
 * It is the water that meets the sea, not the centerline alone: a stream whose
 * banks come near the sea (see `seaReach`) and which does not go straight on
 * into it, but passes it by or runs along it, bends to the sea there and meets
 * the coast at a right angle, or, with no room to bend, is led straight to the
 * nearest tile of the sea. A stream that starts near the sea must have left it first.
 */
export function endAtSea(
  points: readonly Point[],
  sea: Uint8Array,
  mapWidth: number,
  width: number,
): Point[] | undefined {
  const reach = seaReach(width);
  const isSea = ({ x, y }: Point) => sea[y * mapWidth + x] === 1;
  const cutAtSea = (tiles: Point[]) =>
    tiles.slice(0, tiles.findIndex(isSea) + 1);
  const nearest = points.map((tile) => findSea(tile, sea, mapWidth, reach));
  const hit = points.findIndex(isSea);
  const left = nearest.findIndex((found) => !found);
  const met =
    left === -1
      ? -1
      : nearest.findIndex((found, index) => index > left && found);

  // how many tiles a stream that heads for the sea may take to get there
  const limit = 2 * reach;
  if (met === -1 || (hit !== -1 && hit - met <= limit)) {
    return hit === -1 ? undefined : points.slice(0, hit + 1);
  }
  const start = points[met];
  const heading = headingAt(points, met);
  const bent =
    start &&
    heading !== undefined &&
    bendToNearest({
      from: start,
      heading,
      away: nearest[met]?.away ?? 0,
      mapWidth,
      mapHeight: sea.length / mapWidth,
      isTarget: (at) => sea[at] === 1,
      accepts: () => true,
    });
  if (bent) {
    return cutAtSea([...points.slice(0, met), ...bent]);
  }
  let turn = met;
  for (let index = met; index <= met + limit && nearest[index]; ++index) {
    if ((nearest[index]?.away ?? 0) < (nearest[turn]?.away ?? 0)) {
      turn = index;
    }
  }
  const mouth = nearest[turn]?.tile;
  const from = points[turn];
  if (!mouth || !from) {
    return undefined;
  }
  return cutAtSea([...points.slice(0, turn), ...joinTiles([from, mouth])]);
}

/** The tile of the sea nearest to a tile, of those within `reach`, if there is one. */
function findSea(
  { x, y }: Point,
  sea: Uint8Array,
  mapWidth: number,
  reach: number,
): { tile: Point; away: number } | undefined {
  let found: { tile: Point; away: number } | undefined;
  for (let ny = Math.max(0, y - reach); ny <= y + reach; ++ny) {
    for (
      let nx = Math.max(0, x - reach);
      nx <= Math.min(mapWidth - 1, x + reach);
      ++nx
    ) {
      const away = Math.hypot(nx - x, ny - y);
      if (sea[ny * mapWidth + nx] === 1 && away < (found?.away ?? Infinity)) {
        found = { tile: { x: nx, y: ny }, away };
      }
    }
  }
  return found;
}
