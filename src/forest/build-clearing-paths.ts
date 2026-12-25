import type { Point } from '../core/point';
import { addPath } from '../roads/add-path';
import type { RoadMap } from '../roads/road-map';
import type { ClearingPath } from './clearing-path';

/**
 * Finds where a path to `to` starts: the tile of a road's centerline that is
 * nearest to it, or the nearest tile on the border of the map when there are
 * no roads, off the blocked tiles of the map where there is one.
 */
function findStart(map: RoadMap, to: Point): Point {
  const { mapWidth, mapHeight } = map;
  const borders = [
    { x: 0, y: to.y },
    { x: mapWidth - 1, y: to.y },
    { x: to.x, y: 0 },
    { x: to.x, y: mapHeight - 1 },
  ];
  const open = borders.filter(
    ({ x, y }) => map.blocked?.[y * mapWidth + x] !== 1,
  );
  const candidates: Point[] =
    map.roads.length > 0
      ? map.roads.flatMap((road) => road.points)
      : open.length > 0
        ? open
        : borders;
  let nearest = candidates[0] as Point;
  for (const tile of candidates) {
    if (
      Math.hypot(tile.x - to.x, tile.y - to.y) <
      Math.hypot(nearest.x - to.x, nearest.y - to.y)
    ) {
      nearest = tile;
    }
  }
  return nearest;
}

/**
 * Walks from the start of a path towards the center of its clearing and
 * returns the last tile before the first one that `stopAt` marks, or the
 * center when none is.
 */
function stopShort(
  from: Point,
  center: Point,
  stopAt: (x: number, y: number) => boolean,
): Point {
  const steps = Math.ceil(2 * Math.hypot(center.x - from.x, center.y - from.y));
  let last = from;
  for (let step = 1; step <= steps; ++step) {
    const x = Math.floor(from.x + ((center.x - from.x) * step) / steps);
    const y = Math.floor(from.y + ((center.y - from.y) * step) / steps);
    if (stopAt(x, y)) {
      return last;
    }
    last = { x, y };
  }
  return center;
}

/**
 * Lays the paths that lead to clearings, each from the nearest road, or from
 * the nearest border of the map when there are no roads, to the center of its
 * clearing, or to the edge of its template, which a path stops short of. A clearing that a road runs through the center of needs no path
 * and gets none.
 */
export function buildClearingPaths(
  map: RoadMap,
  paths: readonly ClearingPath[],
): void {
  for (const { to: center, width, windiness, stopAt } of paths) {
    const from = findStart(map, center);
    const to = stopAt ? stopShort(from, center, stopAt) : center;
    if (from.x === to.x && from.y === to.y) {
      continue;
    }
    addPath(map, {
      kind: 'branch',
      width,
      windiness,
      from: { x: from.x + 0.5, y: from.y + 0.5 },
      to: { x: to.x + 0.5, y: to.y + 0.5 },
    });
  }
}
