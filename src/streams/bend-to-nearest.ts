import type { Point } from '../core/point';
import { traceTiles } from '../roads/trace-tiles';

/** How far ahead the curve is drawn, as shares of the straight way, tried in turn: the later, the tighter it bends. */
const SWINGS = [1, 0.75, 0.5, 0.25];

export interface BendOptions {
  /** The tile the curve starts on. */
  from: Point;
  /** The way it leaves that tile, in radians. */
  heading: number;
  /** How many tiles away the nearest target lies. */
  away: number;
  mapWidth: number;
  mapHeight: number;
  /** Whether a tile, by its place in the map row by row, is one the curve may end on. */
  isTarget: (at: number) => boolean;
  /** Turns a curve down by its tiles. */
  accepts: (tiles: readonly Point[]) => boolean;
}

/**
 * Bends a line of tiles evenly from the way it runs to the nearest target, such
 * as the coast, which it meets at a right angle. It leaves `from` in the
 * direction of its `heading`, towards a point ahead, and turns there to the
 * target nearest to that point. Returns the tiles, `from` first and the target
 * last, each next to the one before along an edge, or `undefined` when no curve
 * is accepted.
 */
export function bendToNearest(options: BendOptions): Point[] | undefined {
  const { from, heading, away, mapWidth, mapHeight, isTarget, accepts } =
    options;
  for (const swing of SWINGS) {
    const ahead = {
      x: from.x + Math.cos(heading) * away * swing,
      y: from.y + Math.sin(heading) * away * swing,
    };
    if (
      ahead.x < 0 ||
      ahead.y < 0 ||
      ahead.x > mapWidth - 1 ||
      ahead.y > mapHeight - 1
    ) {
      continue;
    }
    let end: Point | undefined;
    let least = Infinity;
    for (let at = 0; at < mapWidth * mapHeight; ++at) {
      const tile = { x: at % mapWidth, y: Math.floor(at / mapWidth) };
      const distance = Math.hypot(tile.x - ahead.x, tile.y - ahead.y);
      if (distance < least && isTarget(at)) {
        end = tile;
        least = distance;
      }
    }
    if (!end) {
      return undefined;
    }
    const tiles = curveThrough(from, ahead, end);
    if (accepts(tiles)) {
      return tiles;
    }
  }
  return undefined;
}

/** The tiles of a quadratic curve that leaves `from` towards `ahead` and comes to `to` from there. */
function curveThrough(from: Point, ahead: Point, to: Point): Point[] {
  const steps = Math.max(
    2,
    Math.ceil(
      2 *
        (Math.hypot(ahead.x - from.x, ahead.y - from.y) +
          Math.hypot(to.x - ahead.x, to.y - ahead.y)),
    ),
  );
  const tiles = [{ x: from.x, y: from.y }];
  let last = from;
  for (let step = 1; step <= steps; ++step) {
    const t = step / steps;
    const blend = (a: number, b: number, c: number) =>
      Math.round((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t ** 2 * c);
    const tile = {
      x: blend(from.x, ahead.x, to.x),
      y: blend(from.y, ahead.y, to.y),
    };
    tiles.push(...traceTiles(last, tile).slice(1));
    last = tile;
  }
  return tiles;
}
