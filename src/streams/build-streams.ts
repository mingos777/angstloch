import type { Point } from '../core/point';
import type { Random } from '../core/random';
import { randomInt } from '../core/random-int';
import { addRoad } from '../roads/add-road';
import { createRoadMap } from '../roads/create-road-map';
import { findAttachPoint } from '../roads/find-attach-point';
import { roadDistance } from '../roads/road-distance';
import { stampRoad } from '../roads/stamp-road';
import { findDeepWater } from './find-deep-water';
import type { LaidStreams } from './laid-streams';
import { openMouths } from './open-mouths';
import { pickRoadOrigin } from '../roads/pick-road-origin';
import { runToSea } from './run-to-sea';
import { runsIntoSea } from './runs-into-sea';
import { seaReach } from './sea-reach';
import { shapeMouth } from './shape-mouth';
import type { MouthShape } from './shape-mouth';
import type { StreamOptions } from './stream-options';

/** How many tiles a tributary keeps off the sea, so that it never reaches it on its own. */
const SEA_GAP = 6;
/** How many tiles more than that lie between the sea and the place where a tributary joins, so that it is no mere stub. */
const JOIN_GAP = 4;

/**
 * Lays the streams of a map of the given size: a main stream that runs from
 * one border to the opposite one through a point near the middle, flowing the
 * way of its `angle`. The options must be valid.
 *
 * With a `sea` (a byte per tile, 1 for the sea) the stream passes a point on
 * land and runs into the sea where its water first meets it, turned round when it would
 * come out of it, and the tributaries stay off the sea: they are cut short
 * before it. With an `estuary` it widens towards its mouth, and
 * with a `delta` it splits into distributaries, which follow it in the list. The water does not
 * include the sea.
 */
export function buildStreams(
  mapWidth: number,
  mapHeight: number,
  random: Random,
  options: StreamOptions,
  sea?: Uint8Array,
): LaidStreams {
  const {
    angle = 'random',
    spring = false,
    width = { min: 1, max: 2 },
    windiness = 0.5,
    shoreWidth = 1,
    tributaries = { min: 0, max: 0 },
    tributaryWidth = { min: 1, max: 1 },
    tributaryAngle = { min: 30, max: 60 },
    tributaryLength,
    estuary,
    delta,
  } = options;
  const map = createRoadMap(mapWidth, mapHeight, random, windiness);

  const degrees = angle === 'random' ? random() * 360 : angle;
  const mainWidth = randomInt(random, width.min, width.max);
  // off the sea, and far enough from it not to rise beside it
  const beach =
    sea &&
    Uint8Array.from(
      roadDistance(sea, mapWidth, mapHeight, 'chebyshev', seaReach(mainWidth)),
      (away) => (away === Infinity ? 0 : 1),
    );
  const origin = pickRoadOrigin(mapWidth, mapHeight, random, beach);
  const source = { x: Math.floor(origin.x), y: Math.floor(origin.y) };
  const distributaries: MouthShape['distributaries'] = [];
  addRoad(map, {
    kind: 'road',
    width: mainWidth,
    origin,
    angle: (degrees * Math.PI) / 180,
    directions: spring ? [1] : [-1, 1],
    reshape:
      sea && ((points) => runToSea(points, source, sea, mapWidth, mainWidth)),
    widen: (points) => {
      if (!sea || !runsIntoSea(points, mapWidth, sea)) {
        return undefined;
      }
      const mouth = shapeMouth(
        { map, sea, points, width: mainWidth, estuary, delta },
        random,
      );
      distributaries.push(...mouth.distributaries);
      return mouth.widths;
    },
  });
  for (const { width, points } of distributaries) {
    stampRoad(map, 'branch', width, points);
  }

  // the tributaries keep off the delta as they do off the sea
  const mouths = sea?.slice();
  for (const { points } of distributaries) {
    for (const { x, y } of points) {
      mouths?.fill(1, y * mapWidth + x, y * mapWidth + x + 1);
    }
  }
  const offshore =
    mouths &&
    roadDistance(mouths, mapWidth, mapHeight, 'chebyshev', SEA_GAP + JOIN_GAP);
  const nearMouth = ({ x, y }: Point, gap: number) =>
    offshore !== undefined && (offshore[y * mapWidth + x] ?? Infinity) <= gap;

  // a tributary leaves the stream against its flow, to either side, so that
  // the water of the two joins at an acute angle
  for (
    let n = randomInt(random, tributaries.min, tributaries.max);
    n > 0;
    --n
  ) {
    const attach = findAttachPoint(
      map,
      random,
      (tile) => !nearMouth(tile, SEA_GAP + JOIN_GAP),
    );
    if (!attach) {
      break;
    }
    addRoad(map, {
      kind: 'branch',
      width: randomInt(random, tributaryWidth.min, tributaryWidth.max),
      origin: { x: attach.tile.x + 0.5, y: attach.tile.y + 0.5 },
      angle:
        attach.heading +
        Math.PI +
        (random() < 0.5 ? 1 : -1) *
          ((randomInt(random, tributaryAngle.min, tributaryAngle.max) *
            Math.PI) /
            180),
      directions: [1],
      maxLength: tributaryLength
        ? randomInt(random, tributaryLength.min, tributaryLength.max)
        : undefined,
      reshape:
        sea &&
        ((points) => {
          const end = points.findIndex((tile) => nearMouth(tile, SEA_GAP));
          return end === -1 ? points : points.slice(0, end);
        }),
    });
  }

  if (sea) {
    openMouths(map, sea);
  }

  return {
    map,
    // the tributaries grow away from the stream they join, and the water flows the other way
    streams: map.roads.map((stream) =>
      stream.kind === 'branch' && !runsIntoSea(stream.points, mapWidth, sea)
        ? { ...stream, points: [...stream.points].reverse() }
        : stream,
    ),
    water: map.covered,
    deep: findDeepWater(map.roads, mapWidth, mapHeight, shoreWidth, sea),
  };
}
