import type { Area } from '../core/area';
import { DIRECTIONS } from '../core/directions';
import { pickRandom } from '../core/pick-random';
import type { Point } from '../core/point';
import type { Random } from '../core/random';
import { brushOffsets } from '../roads/brush-offsets';
import { extendPastBorder } from '../roads/extend-past-border';
import { growRoad } from '../roads/grow-road';
import { joinTiles } from '../roads/join-tiles';
import type { RoadMap } from '../roads/road-map';

/** What a tile means to a track: open ground, something it may break through but had better not run along (a hedge, a lane), or something it cannot cross (a building, water). */
export type TrackGround = 'open' | 'soft' | 'blocked';

/** How many lines are drawn. */
const TRIES = 400;
/** How many lines that get through are compared. */
const ENOUGH = 12;
/** How far from the yard a track may walk round the buildings before it winds off, in tiles. */
const WAY_OUT = 14;
/** How far a track may turn from the straight way off its yard, in degrees. */
const SPREAD = 70;
/** The same with an angle, where it may have to turn further. */
const SQUARELY = 100;

/** What `findTrack` is asked for. */
export interface TrackRequest {
  /** The yard, a square. */
  yard: Area;
  /** The width in tiles. */
  width: number;
  /** The direction in degrees to leave in, or any. */
  angle: number | 'random';
  /** What is on a tile of the map. The yard itself is open. */
  groundAt: (x: number, y: number) => TrackGround;
}

/** The turn between two directions in degrees, from 0 to 180. */
function turnBetween(one: number, other: number): number {
  return Math.abs(((((one - other) % 360) + 540) % 360) - 180);
}

/**
 * Finds the centerline of a track from a yard to the edge of the map, over no
 * blocked tile, or `undefined` when there is no way. It walks out of the yard
 * through a gap between the buildings, by the shortest way, and winds off from
 * there like a road. Of the lines that get through, it takes the one that runs
 * over the fewest soft tiles, so a track crosses hedges and lanes rather than
 * running along them, and with an `angle` the one that leaves nearest to it.
 */
export function findTrack(
  map: RoadMap,
  random: Random,
  { yard, width, angle, groundAt }: TrackRequest,
): Point[] | undefined {
  const { mapWidth, mapHeight } = map;
  const offsets = brushOffsets(width);
  const inYard = ({ x, y }: Point) =>
    x >= yard.x &&
    y >= yard.y &&
    x < yard.x + yard.width &&
    y < yard.y + yard.height;
  /** How many soft tiles a track covers there, or `Infinity` when it is blocked. */
  const costAt = ({ x, y }: Point): number => {
    let cost = 0;
    for (const offset of offsets) {
      const [tx, ty] = [x + offset.x, y + offset.y];
      if (tx < 0 || ty < 0 || tx >= mapWidth || ty >= mapHeight) {
        continue;
      }
      const ground = groundAt(tx, ty);
      if (ground === 'blocked') {
        return Infinity;
      }
      cost += ground === 'soft' ? 1 : 0;
    }
    return cost;
  };

  const ways = findWaysOut(yard, inYard, costAt, map);
  if (ways.length === 0) {
    return undefined;
  }
  const middle = {
    x: yard.x + yard.width / 2,
    y: yard.y + yard.height / 2,
  };
  let best: { points: Point[]; cost: number } | undefined;
  let found = 0;
  for (let attempt = 0; attempt < TRIES && found < ENOUGH; ++attempt) {
    const way = pickRandom(random, ways);
    const start = way[way.length - 1] as Point;
    const origin = { x: start.x + 0.5, y: start.y + 0.5 };
    const off =
      (Math.atan2(origin.y - middle.y, origin.x - middle.x) * 180) / Math.PI;
    const aside = 2 * random() - 1;
    // with an angle, close to it at first, and further off with every try
    const heading =
      angle === 'random'
        ? off + aside * SPREAD
        : angle + (aside * 180 * attempt) / TRIES;
    if (turnBetween(heading, off) > SQUARELY) {
      continue;
    }
    const points = joinTiles([
      ...way,
      ...growRoad(map, {
        origin,
        angle: (heading * Math.PI) / 180,
        directions: [1],
      }),
    ]);
    // a line that comes back to the yard starts where it leaves it for good
    let first = points.length - 1;
    while (first > 0 && !inYard(points[first] as Point)) {
      --first;
    }
    const track = points.slice(first);
    let cost = 0;
    for (const tile of [
      ...track,
      ...extendPastBorder(track, mapWidth, mapHeight),
    ]) {
      cost += costAt(tile);
      if (cost === Infinity) {
        break;
      }
    }
    if (cost === Infinity) {
      continue;
    }
    ++found;
    // a degree off the angle counts as much as a soft tile, and so does a tile of the way round the buildings
    const total =
      cost +
      way.length +
      (angle === 'random' ? 0 : turnBetween(heading, angle));
    if (!best || total < best.cost) {
      best = { points: track, cost: total };
    }
  }
  return best?.points;
}

/** The shortest ways from the yard to every tile near it that a track fits on, each its tiles from the yard on. */
function findWaysOut(
  yard: Area,
  inYard: (tile: Point) => boolean,
  costAt: (tile: Point) => number,
  { mapWidth, mapHeight }: RoadMap,
): Point[][] {
  const from = new Map<number, Point | undefined>();
  const indexOf = ({ x, y }: Point) => y * mapWidth + x;
  let edge: Point[] = [];
  for (let y = yard.y; y < yard.y + yard.height; ++y) {
    for (let x = yard.x; x < yard.x + yard.width; ++x) {
      from.set(indexOf({ x, y }), undefined);
      edge.push({ x, y });
    }
  }
  const ways: Point[][] = [];
  for (let step = 0; step < WAY_OUT; ++step) {
    const next: Point[] = [];
    for (const tile of edge) {
      for (const { x: dx, y: dy } of DIRECTIONS) {
        const beyond = { x: tile.x + dx, y: tile.y + dy };
        if (
          beyond.x < 0 ||
          beyond.y < 0 ||
          beyond.x >= mapWidth ||
          beyond.y >= mapHeight ||
          from.has(indexOf(beyond)) ||
          // up to the first hedge or lane, which the track itself crosses
          costAt(beyond) > 0
        ) {
          continue;
        }
        from.set(indexOf(beyond), tile);
        next.push(beyond);
        const way: Point[] = [];
        for (
          let at: Point | undefined = beyond;
          at;
          at = inYard(at) ? undefined : from.get(indexOf(at))
        ) {
          way.unshift(at);
        }
        ways.push(way);
      }
    }
    edge = next;
  }
  return ways;
}
