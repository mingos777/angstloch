import { assertFraction } from '../core/assert-fraction';
import { assertRange } from '../core/assert-range';
import { assertTile } from '../core/assert-tile';
import type { Range } from '../core/range';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { createSimplexNoise } from '../noise/create-simplex-noise';
import { makePermanent } from '../pipeline/make-permanent';
import type { MapStep } from '../pipeline/map-step';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { assertVerge } from '../roads/assert-verge';
import { pruneVerge } from '../roads/prune-verge';
import { roadDistance } from '../roads/road-distance';
import type { LayShoreOptions } from './lay-shore-options';
import { planSea } from './plan-sea';
import type { Shore } from './shore';
import { traceCoast } from './trace-coast';

/** Tiles along the coast from one bay to the next. */
const BAY_LENGTH = 30;
/** Tiles along the coast over which the width of the shallows and of the sand drifts. */
const WIDTH_SCALE = 20;
/** The rows of the noise that decide the bends of the waterline and the widths, far enough apart to have nothing in common. */
const LANES = { bend: 0, shallow: 50, sand: 100 };

/** Throws a `RangeError` unless both ends are fractions above 0 and below 1, in order. */
function assertReach(reach: Range): void {
  for (const [end, value] of [
    ['min', reach.min],
    ['max', reach.max],
  ] as const) {
    if (!(value > 0 && value < 1)) {
      throw new RangeError(
        `reach.${end} must be above 0 and below 1, got ${String(value)}`,
      );
    }
  }
  if (reach.min > reach.max) {
    throw new RangeError(
      `reach.min (${String(reach.min)}) must not exceed reach.max (${String(reach.max)})`,
    );
  }
}

/**
 * A step that lays the sea along one side of the map: deep water, a band of
 * shallow water along a winding waterline, and a band of sand on the land. It
 * paints over whatever is there, then clears the trees of its verge, behind
 * the sand. The sea is one piece, and so is the land. It adds `shore`, the side
 * of the sea, its waterline and the tiles of the beach, which later steps tell
 * the sea from a stream and the beach from other sand by.
 *
 * It must come before the steps that lay streams and roads, and a map has one
 * shore: it throws when `streams`, `roads` or `shore` is already in the state.
 * Throws a `RangeError` at once for a bad option.
 */
export function layShore(
  options: LayShoreOptions = {},
): MapStep<
  { roads?: unknown; shore?: unknown; streams?: unknown },
  { shore: Shore }
> {
  const {
    angle = 'random',
    reach = { min: 0.25, max: 0.4 },
    windiness = 0.5,
    shoreWidth = { min: 2, max: 4 },
    sandWidth = { min: 1, max: 4 },
    shallowTile = Tile.ShallowWater,
    deepTile = Tile.DeepWater,
    sandTile = Tile.Sand,
  } = options;
  if (angle !== 'random' && !Number.isFinite(angle)) {
    throw new RangeError(
      `angle must be a finite number or 'random', got ${String(angle)}`,
    );
  }
  assertReach(reach);
  assertFraction('windiness', windiness);
  assertRange('shoreWidth', shoreWidth, 0);
  assertRange('sandWidth', sandWidth, 0);
  assertTile('shallowTile', shallowTile);
  assertTile('deepTile', deepTile);
  assertTile('sandTile', sandTile);
  assertVerge('layShore', options);

  return step<
    { roads?: unknown; shore?: unknown; streams?: unknown },
    { shore: Shore }
  >('layShore', { adds: ['shore'] }, (state, { random }) => {
    // the order is wrong however often the map is built again
    if (state.streams !== undefined || state.roads !== undefined) {
      throw makePermanent(
        new TypeError(
          'Step "layShore" must come before the steps that lay streams and roads',
        ),
      );
    }
    if (state.shore !== undefined) {
      throw makePermanent(
        new TypeError('Step "layShore" may run only once, a map has one shore'),
      );
    }
    const { width, height } = state.grid;
    const degrees = angle === 'random' ? random() * 360 : angle;
    const radians = (degrees * Math.PI) / 180;
    const share = reach.min + (reach.max - reach.min) * random();
    const noise = createSimplexNoise(random);

    const sea = planSea({
      mapWidth: width,
      mapHeight: height,
      angle: radians,
      reach: share,
      windiness,
      bend: (along) => noise(along / BAY_LENGTH, LANES.bend),
    });
    /** The width of a band beside a tile, which drifts along the coast. */
    const widthAt = (x: number, y: number, range: Range, lane: number) => {
      const along =
        (y + 0.5 - height / 2) * Math.cos(radians) -
        (x + 0.5 - width / 2) * Math.sin(radians);
      const drift = (noise(along / WIDTH_SCALE, lane) + 1) / 2;
      // one more than the span, so that the widest is as likely as the rest
      return Math.min(
        range.max,
        range.min + (range.max - range.min + 1) * drift,
      );
    };

    const land = sea.map((wet) => 1 - wet);
    const toLand = roadDistance(
      land,
      width,
      height,
      'euclidean',
      shoreWidth.max,
    );
    const toSea = roadDistance(sea, width, height, 'euclidean', sandWidth.max);
    const shore = sea.slice();
    const sand: Point[] = [];
    for (let at = 0; at < sea.length; ++at) {
      const x = at % width;
      const y = Math.floor(at / width);
      if (sea[at] === 1) {
        const shallow =
          (toLand[at] ?? Infinity) <= widthAt(x, y, shoreWidth, LANES.shallow);
        stampTile(state, x, y, shallow ? shallowTile : deepTile);
      } else if (
        (toSea[at] ?? Infinity) <= widthAt(x, y, sandWidth, LANES.sand)
      ) {
        stampTile(state, x, y, sandTile);
        shore[at] = 1;
        sand.push({ x, y });
      }
    }
    if ((options.clearance ?? 0) + (options.falloff ?? 0) > 0) {
      pruneVerge(state, shore, options, random);
    }
    return {
      shore: { angle: degrees, coast: traceCoast(sea, width, height), sand },
    };
  });
}
