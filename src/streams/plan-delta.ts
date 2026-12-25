import type { Point } from '../core/point';
import type { Random } from '../core/random';
import { randomInt } from '../core/random-int';
import { growCenterline } from '../roads/grow-centerline';
import { joinTiles } from '../roads/join-tiles';
import type { RoadMap } from '../roads/road-map';

/** The angle in degrees between the main stream and its outermost distributary. */
const FAN = { min: 35, max: 55 };
/** How much wider or narrower that angle gets, in turn, when a distributary does not fit. */
const SCALES = [1, 0.8, 1.25, 0.6, 1.5];
/** How much of the windiness of the stream its distributaries keep: they are short and close together. */
const CALM = 0.4;
/** The share of the delta's length over which the distributaries leave the stream one after another. */
const STAGGER = 0.4;
/** The least tiles of land between two distributaries, once they have parted. */
const LAND_GAP = 3;
/** The share of its length by which a distributary must have parted from the others. */
const PARTED = 0.7;
/** How many times the length of the delta a distributary may be long. */
const MAX_STRETCH = 2;
/** The share of the main stream that a delta may take. */
const MAX_SHARE = 0.75;

/** How fast the distributaries thin out as they grow in number: at 1 their widths would add up to that of the stream, below it they add up to more. */
const THINNING = 0.75;

export interface DeltaSpec {
  map: RoadMap;
  /** A byte per tile, 1 for the sea. */
  sea: Uint8Array;
  /** The centerline of the main stream, which ends in the sea. */
  points: readonly Point[];
  /** Number of mouths, the main stream's included. */
  branches: number;
  /** How many tiles before the mouth the main stream splits. */
  length: number;
  /** Width of the main stream where it splits. */
  streamWidth: number;
}

export interface DeltaPlan {
  /** The index of the point of the main stream where the first distributary leaves it. */
  split: number;
  /** Width of the distributaries, and of the main stream below the split. */
  width: number;
  /** The centerlines of the distributaries, from the main stream to the sea. */
  distributaries: Point[][];
}

/**
 * Plans the delta of a stream: distributaries that leave the main stream one
 * after another, to either side in turn, the outermost first, and fan out to
 * the sea with land between them. Each is narrower than the stream (but never
 * narrower than a tile). One that
 * finds no way to the sea, or comes too close to the others, is tried at other
 * angles and then left out. Returns `undefined` when none fits.
 */
export function planDelta(
  spec: DeltaSpec,
  random: Random,
): DeltaPlan | undefined {
  const { map, sea, points, branches, streamWidth } = spec;
  const { mapWidth, mapHeight } = map;
  const last = points.length - 1;
  const length = Math.min(spec.length, Math.floor(last * MAX_SHARE));
  const split = last - length;
  const mouth = points[last];
  const width = Math.max(
    1,
    Math.min(streamWidth - 1, Math.round(streamWidth / branches ** THINNING)),
  );
  const fan = (randomInt(random, FAN.min, FAN.max) * Math.PI) / 180;
  const firstSide = random() < 0.5 ? 1 : -1;
  const isSea = ({ x, y }: Point) => sea[y * mapWidth + x] === 1;

  const distributaries: Point[][] = [];
  const isNear = (tile: Point) => {
    const near = (gap: number) => (other: Point) =>
      Math.max(Math.abs(other.x - tile.x), Math.abs(other.y - tile.y)) < gap;
    return (
      points.slice(0, split).some(near((streamWidth + width) / 2 + LAND_GAP)) ||
      [points.slice(split), ...distributaries].some((others) =>
        others.some(near(width + LAND_GAP)),
      )
    );
  };

  for (let index = 0; index < branches - 1; ++index) {
    const start =
      points[split + Math.round((index / branches) * STAGGER * length)];
    if (!start || !mouth) {
      break;
    }
    const heading = Math.atan2(mouth.y - start.y, mouth.x - start.x);
    const side = index % 2 === 0 ? firstSide : -firstSide;
    // how many leave to this side, and how many of them have left already
    const onSide = Math.ceil((branches - 1 - (index % 2)) / 2);
    const offset = (fan * (onSide - Math.floor(index / 2))) / onSide;
    // the other side too, when there is no room on its own
    const turns = [side, -side].flatMap((way) =>
      SCALES.map((scale) => way * scale * offset),
    );
    for (const [attempt, turn] of turns.entries()) {
      const origin = { x: start.x + 0.5, y: start.y + 0.5 };
      const grown = joinTiles([
        origin,
        ...growCenterline({
          mapWidth,
          mapHeight,
          origin,
          angle: heading + turn,
          windiness: map.windiness * CALM,
          noise: map.noise,
          direction: 1,
          // rows of the noise that no road or tributary uses
          lane: -20 - index * 7.31 - attempt * 1.7,
          maxLength: Math.ceil(length * MAX_STRETCH),
        }),
      ]);
      const end = grown.findIndex(isSea);
      const tiles = grown.slice(0, end + 1);
      const parted = tiles.findIndex((tile) => !isNear(tile));
      if (
        parted !== -1 &&
        parted <= tiles.length * PARTED &&
        !tiles.slice(parted).some(isNear)
      ) {
        distributaries.push(tiles);
        break;
      }
    }
  }
  return distributaries.length > 0
    ? { split, width, distributaries }
    : undefined;
}
