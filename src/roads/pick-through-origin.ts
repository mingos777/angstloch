import type { Point } from '../core/point';
import type { Random } from '../core/random';
import { cutAtBlocked } from './cut-at-blocked';
import { growRoad } from './grow-road';
import { pickRoadOrigin } from './pick-road-origin';
import type { RoadMap } from './road-map';

/** How many places are tried for one whose road reaches the border. */
const ATTEMPTS = 30;

/**
 * Picks the place near the middle of the map that the main road passes, in
 * tile units, for a road at `angle`, in radians. On a map with `blocked`
 * tiles the road from there reaches the border at one end at least, so that
 * it is no stub from one blocked tile to another; when no place tried does,
 * it is the one with the longest road.
 */
export function pickThroughOrigin(
  map: RoadMap,
  random: Random,
  angle: number,
): Point {
  const { mapWidth, mapHeight, blocked } = map;
  let best = pickRoadOrigin(mapWidth, mapHeight, random, blocked);
  if (!blocked) {
    return best;
  }
  const onBorder = (tile: Point | undefined) =>
    tile !== undefined &&
    (tile.x === 0 ||
      tile.y === 0 ||
      tile.x === mapWidth - 1 ||
      tile.y === mapHeight - 1);
  let longest = 0;
  let origin = best;
  for (let attempt = 1; ; ++attempt) {
    const { points } = cutAtBlocked(
      map,
      growRoad(map, { origin, angle, directions: [-1, 1] }),
      { x: Math.floor(origin.x), y: Math.floor(origin.y) },
      1,
    );
    if (points.length > 1 && (onBorder(points[0]) || onBorder(points.at(-1)))) {
      return origin;
    }
    if (points.length > longest) {
      longest = points.length;
      best = origin;
    }
    if (attempt === ATTEMPTS) {
      return best;
    }
    origin = pickRoadOrigin(mapWidth, mapHeight, random, blocked);
  }
}
