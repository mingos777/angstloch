import type { Point } from '../core/point';
import type { Random } from '../core/random';
import { randomInt } from '../core/random-int';
import type { RoadMap } from '../roads/road-map';
import type { DeltaOptions } from './delta-options';
import type { EstuaryOptions } from './estuary-options';
import { planDelta } from './plan-delta';
import { widenToMouth } from './widen-to-mouth';

export interface MouthSpec {
  map: RoadMap;
  /** A byte per tile, 1 for the sea. */
  sea: Uint8Array;
  /** The centerline of the main stream, which ends in the sea. */
  points: readonly Point[];
  /** Width of the stream. */
  width: number;
  estuary?: EstuaryOptions;
  delta?: DeltaOptions;
}

export interface MouthShape {
  /** The width of the main stream at each of its points, or `undefined` when it is the same throughout. */
  widths?: number[];
  /** The distributaries that leave the main stream, each running to the sea. */
  distributaries: { width: number; points: Point[] }[];
}

/**
 * Decides what a stream looks like where it runs into the sea: it widens over
 * an `estuary`, splits into a `delta`, or first widens and then splits.
 */
export function shapeMouth(spec: MouthSpec, random: Random): MouthShape {
  const { map, sea, points, width, estuary, delta } = spec;
  const wide = estuary && {
    length: pick(estuary.length ?? { min: 10, max: 20 }),
    width: Math.max(width, pick(estuary.width ?? { min: 8, max: 12 })),
  };
  const plan =
    delta &&
    planDelta(
      {
        map,
        sea,
        points,
        branches: pick(delta.branches ?? { min: 2, max: 4 }),
        length: pick(delta.length ?? { min: 15, max: 25 }),
        streamWidth: wide?.width ?? width,
      },
      random,
    );
  if (!wide && !plan) {
    return { distributaries: [] };
  }
  // the part of the stream above the delta, up to and with the split
  const above = plan ? plan.split + 1 : points.length;
  return {
    widths: [
      ...widenToMouth(above, width, wide?.length ?? 1, wide?.width ?? width),
      ...points.slice(above).map(() => plan?.width ?? width),
    ],
    distributaries: (plan?.distributaries ?? []).map((tiles) => ({
      width: plan?.width ?? width,
      points: tiles,
    })),
  };

  function pick({ min, max }: { min: number; max: number }): number {
    return randomInt(random, min, max);
  }
}
