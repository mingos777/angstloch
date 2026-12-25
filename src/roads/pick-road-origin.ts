import type { Point } from '../core/point';
import type { Random } from '../core/random';

/** How many places are tried before the open tile nearest to the last one is taken. */
const ATTEMPTS = 30;

/**
 * Picks the place near the middle of the map that a road or a stream passes, or
 * where it starts, in tile units: anywhere in the middle half of the map, off
 * the `blocked` tiles (a byte per tile, 1 for blocked) when there are any.
 */
export function pickRoadOrigin(
  mapWidth: number,
  mapHeight: number,
  random: Random,
  blocked?: Uint8Array,
): Point {
  const pick = () => ({
    x: mapWidth * (0.25 + 0.5 * random()),
    y: mapHeight * (0.25 + 0.5 * random()),
  });
  let origin = pick();
  if (!blocked) {
    return origin;
  }
  const isOpen = ({ x, y }: Point) =>
    blocked[Math.floor(y) * mapWidth + Math.floor(x)] !== 1;
  for (let attempt = 1; !isOpen(origin) && attempt < ATTEMPTS; ++attempt) {
    origin = pick();
  }
  if (isOpen(origin)) {
    return origin;
  }
  let nearest = origin;
  let least = Infinity;
  for (let at = 0; at < blocked.length; ++at) {
    const tile = {
      x: (at % mapWidth) + 0.5,
      y: Math.floor(at / mapWidth) + 0.5,
    };
    const away = Math.hypot(tile.x - origin.x, tile.y - origin.y);
    if (blocked[at] !== 1 && away < least) {
      nearest = tile;
      least = away;
    }
  }
  return nearest;
}
