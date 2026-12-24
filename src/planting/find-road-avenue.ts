import type { Grid } from '../core/grid';
import type { Road } from '../roads/road';
import type { AvenueRows } from './avenue-rows';

/** How many tiles of the centerline ahead and behind tell which way a road runs. */
const REACH = 3;

/**
 * The spots along a winding road: the tiles near its centerline whose
 * `distance` to the nearest road tile, counted along edges, is `offset` (0 on
 * the road, 1 right beside it), or, with an `offset` of 0, the tiles of the
 * road that have ground beside them. Each is on the side it lies on of the
 * nearest tile of the centerline, seen the way the road runs there. A tile
 * straight past an end of the road is on neither side.
 */
export function findRoadAvenue(
  road: Road,
  offset: number,
  distance: Uint8Array,
  grid: Grid,
): AvenueRows {
  const { points, width } = road;
  const { width: mapWidth } = grid;
  const reach = Math.ceil(width / 2) + offset;
  const distanceAt = (x: number, y: number) =>
    grid.inBounds(x, y) ? (distance[y * mapWidth + x] ?? 0) : 1;

  // the nearest tile of the centerline to every tile near it
  const nearest = new Map<number, { along: number; gap: number }>();
  points.forEach((point, along) => {
    for (let dy = -reach; dy <= reach; ++dy) {
      for (let dx = -reach; dx <= reach; ++dx) {
        const [x, y] = [point.x + dx, point.y + dy];
        if (!grid.inBounds(x, y) || distanceAt(x, y) !== offset) {
          continue;
        }
        const at = y * mapWidth + x;
        const gap = dx * dx + dy * dy;
        if (gap < (nearest.get(at)?.gap ?? Infinity)) {
          nearest.set(at, { along, gap });
        }
      }
    }
  });

  const avenue: AvenueRows = { length: points.length, sides: [[], []] };
  for (const [at, { along }] of nearest) {
    const [x, y] = [at % mapWidth, Math.floor(at / mapWidth)];
    const behind = points[Math.max(0, along - REACH)];
    const ahead = points[Math.min(points.length - 1, along + REACH)];
    if (!behind || !ahead) {
      continue;
    }
    // the way off the road: where the tiles get further from it
    const outX = distanceAt(x + 1, y) - distanceAt(x - 1, y);
    const outY = distanceAt(x, y + 1) - distanceAt(x, y - 1);
    const turn = (ahead.x - behind.x) * outY - (ahead.y - behind.y) * outX;
    if (turn !== 0) {
      avenue.sides[turn < 0 ? 0 : 1].push({ x, y, along });
    }
  }
  return avenue;
}
