import type { Point } from '../core/point';
import type { RoadMap } from './road-map';

/** A centerline cut to the stretch that keeps off the blocked tiles. */
export interface CutRoad {
  /** The tiles that are left, none when every tile is blocked. */
  points: Point[];
  /** The tiles past the start and past the end where the road was cut, the nearest first, as many as the road is wide at most. */
  beyondStart: Point[];
  beyondEnd: Point[];
}

/**
 * Cuts a centerline to the stretch of open tiles that passes nearest to
 * `origin`: from there it ends at the last tile before a blocked one, each way.
 * An end that is cut never lies on the border of the map, where it would count
 * as an exit: it is moved back until it is off it, but for a last tile.
 */
export function cutAtBlocked(
  map: Pick<RoadMap, 'blocked' | 'mapHeight' | 'mapWidth'>,
  points: readonly Point[],
  origin: Point,
  width: number,
): CutRoad {
  const { mapWidth, mapHeight, blocked } = map;
  const isOpen = (tile: Point | undefined) =>
    tile !== undefined && blocked?.[tile.y * mapWidth + tile.x] !== 1;
  const onBorder = (tile: Point | undefined) =>
    tile !== undefined &&
    (tile.x === 0 ||
      tile.y === 0 ||
      tile.x === mapWidth - 1 ||
      tile.y === mapHeight - 1);

  let at = -1;
  let least = Infinity;
  points.forEach((tile, index) => {
    const away = Math.hypot(tile.x - origin.x, tile.y - origin.y);
    if (isOpen(tile) && away < least) {
      at = index;
      least = away;
    }
  });
  if (at === -1) {
    return { points: [], beyondStart: [], beyondEnd: [] };
  }
  let first = at;
  while (isOpen(points[first - 1])) {
    --first;
  }
  let last = at;
  while (isOpen(points[last + 1])) {
    ++last;
  }
  if (first > 0) {
    while (first < last && onBorder(points[first])) {
      ++first;
    }
  }
  if (last < points.length - 1) {
    while (last > first && onBorder(points[last])) {
      --last;
    }
  }

  /** The road goes on for its width, but not to the other side of what blocks it. */
  const beyond = (tiles: Point[]) => {
    const reached = tiles.findIndex((tile) => !isOpen(tile));
    const across = tiles.findIndex(
      (tile, index) => index > reached && isOpen(tile),
    );
    return tiles.slice(0, across === -1 ? width : Math.min(width, across));
  };
  return {
    points: points.slice(first, last + 1),
    beyondStart: beyond(points.slice(0, first).reverse()),
    beyondEnd: beyond(points.slice(last + 1)),
  };
}
