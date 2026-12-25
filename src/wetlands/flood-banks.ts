import { assertDistanceMetric } from '../core/assert-distance-metric';
import { assertFraction } from '../core/assert-fraction';
import { assertRange } from '../core/assert-range';
import { assertTile } from '../core/assert-tile';
import type { Random } from '../core/random';
import { Tile } from '../core/tile';
import { createFractalNoise } from '../noise/create-fractal-noise';
import { createSimplexNoise } from '../noise/create-simplex-noise';
import type { NoiseFunction } from '../noise/noise-function';
import { transformNoise } from '../noise/transform-noise';
import type { MapStep } from '../pipeline/map-step';
import { Reserve } from '../pipeline/reserve';
import { step } from '../pipeline/step';
import type { Road } from '../roads/road';
import { roadDistance } from '../roads/road-distance';
import { rebuildSea } from '../shore/rebuild-sea';
import type { Shore } from '../shore/shore';
import { rebuildStreamMap } from '../streams/rebuild-stream-map';
import { isFree } from '../pipeline/is-free';
import { assertNoiseLevel } from './assert-noise-level';
import type { BankPools } from './bank-pools';
import { buildWetland } from './build-wetland';
import { findPoolSites } from './find-pool-sites';
import type { FloodBanksOptions } from './flood-banks-options';
import { poolDisc } from './pool-disc';
import type { WetlandBands } from './wetland-bands';

/** Throws a `RangeError` for a bad option of the pools, and returns their bands. */
function resolvePools(pools: BankPools): WetlandBands {
  const {
    count = { min: 0, max: 0 },
    size = { min: 2, max: 4 },
    deepLevel = -0.5,
    reedLevel = -0.2,
    reedDensity = 0.2,
    standingTrees = 0.5,
    deadTrees = 0.3,
    treeTile = Tile.Tree,
    deepTile = Tile.DeepWater,
    shallowTile = Tile.ShallowWater,
    reedTile = Tile.Reeds,
    deadTreeTile = Tile.DeadTree,
  } = pools;
  assertRange('pools.count', count, 0);
  assertRange('pools.size', size, 1);
  assertNoiseLevel('pools.deepLevel', deepLevel);
  assertNoiseLevel('pools.reedLevel', reedLevel);
  if (deepLevel > reedLevel || reedLevel > 0) {
    throw new RangeError(
      `pools.deepLevel (${String(deepLevel)}) must not exceed pools.reedLevel (${String(reedLevel)}), nor that 0`,
    );
  }
  assertFraction('pools.reedDensity', reedDensity);
  assertFraction('pools.standingTrees', standingTrees);
  assertFraction('pools.deadTrees', deadTrees);
  const tiles = { treeTile, deepTile, shallowTile, reedTile, deadTreeTile };
  for (const [name, value] of Object.entries(tiles)) {
    assertTile(`pools.${name}`, value);
  }
  // the water of a pool ends at its rim, where the wetness reaches 0
  return {
    ...tiles,
    deepLevel,
    reedLevel,
    waterLevel: 0,
    mudLevel: 0,
    reedDensity,
    standingTrees,
    deadTrees,
    mudTile: Tile.Mud,
  };
}

/**
 * A step that lays mud on the banks of the streams, a riparian forest. The
 * wetness of a tile mixes a slope with noise, by `roughness`: the slope is -1
 * at the water of every stream, tributaries included, and rises to 1 at the
 * reach, which drifts between the ends of `reach` over the map. A tile within
 * the reach whose wetness is below `mudLevel` is mud. Mud covers only the
 * base tile, off the reserved tiles, so the trees on it stay. Nothing beyond
 * the reach changes, and the water of the streams stays as `layStreams` laid
 * it, so the stream looks no wider. It draws no random numbers but the seeds
 * of its noises, and adds no extras.
 *
 * It needs `streams`, so it must come after `layStreams`, and before the steps
 * that lay roads, which then cross the mud dry. Throws a `RangeError` at once
 * for a bad option.
 */
export function floodBanks(
  options: FloodBanksOptions = {},
): MapStep<{ shore?: Shore; streams: Road[] }> {
  const {
    reach = { min: 4, max: 10 },
    reachScale = 50,
    distance = 'euclidean',
    roughness = 0.5,
    scaleX = 12,
    scaleY = 12,
    rotation = 0,
    octaves = 3,
    persistence = 0.5,
    lacunarity = 2,
    mudLevel = 0.35,
    mudTile = Tile.Mud,
    pools = {},
  } = options;
  assertRange('reach', reach, 1);
  assertDistanceMetric('distance', distance);
  assertFraction('roughness', roughness);
  assertNoiseLevel('mudLevel', mudLevel);
  assertTile('mudTile', mudTile);
  const poolBands = resolvePools(pools);
  const poolCount = pools.count ?? { min: 0, max: 0 };
  const poolSize = pools.size ?? { min: 2, max: 4 };

  const fractal = (random: Random): NoiseFunction =>
    createFractalNoise(createSimplexNoise(random), {
      octaves,
      persistence,
      lacunarity,
    });
  const buildNoise = (random: Random): NoiseFunction =>
    transformNoise(options.noise ?? fractal(random), {
      scaleX,
      scaleY,
      rotation,
    });
  const buildReachNoise = (random: Random): NoiseFunction =>
    transformNoise(createSimplexNoise(random), {
      scaleX: reachScale,
      scaleY: reachScale,
    });
  // build them once to throw for a bad scale, rotation or fractal option now
  buildNoise(() => 0);
  buildReachNoise(() => 0);

  return step<{ shore?: Shore; streams: Road[] }>(
    'floodBanks',
    { needs: ['streams'] },
    (state, { random }) => {
      const { grid, base, reserved } = state;
      const { width, height } = grid;
      const noise = buildNoise(random);
      const reachNoise = buildReachNoise(random);
      const { water } = rebuildStreamMap(
        state.streams,
        width,
        height,
        state.shore && rebuildSea(state.shore, width, height),
      );
      const distances = roadDistance(
        water,
        width,
        height,
        distance,
        reach.max + 1,
      );
      const span = reach.max - reach.min;
      // the share of the wetness that the noise gives
      const rough = (x: number, y: number) =>
        roughness * noise(x + 0.5, y + 0.5);
      // the tiles the mud covers, trees and all
      const zone = new Uint8Array(width * height);
      for (let y = 0; y < height; ++y) {
        for (let x = 0; x < width; ++x) {
          const at = y * width + x;
          const away = distances[at] ?? Infinity;
          if (away > reach.max) {
            continue;
          }
          const drift = (reachNoise(x + 0.5, y + 0.5) + 1) / 2;
          const tiles = reach.min + span * drift;
          if (away >= tiles) {
            continue;
          }
          const slope = -1 + (2 * away) / tiles;
          if ((1 - roughness) * slope + rough(x, y) < mudLevel) {
            zone[at] = 1;
          }
        }
      }
      if (poolCount.max > 0) {
        // free tiles of the mud with mud all round them and no water of a
        // stream beside them, so that a pool has a rim of mud
        const fits = Uint8Array.from(zone, (inside, at) => {
          const x = at % width;
          const y = Math.floor(at / width);
          if (inside !== 1 || !isFree(state, x, y)) {
            return 0;
          }
          for (let ny = y - 1; ny <= y + 1; ++ny) {
            for (let nx = x - 1; nx <= x + 1; ++nx) {
              const there = ny * width + nx;
              if (
                !grid.inBounds(nx, ny) ||
                zone[there] !== 1 ||
                water[there] === 1
              ) {
                return 0;
              }
            }
          }
          return 1;
        });
        const sites = findPoolSites(
          fits,
          width,
          height,
          poolCount,
          poolSize,
          random,
        );
        // the slope of each pool: -1 in its middle, rising towards 0 at its rim
        const pooled = new Float32Array(width * height).fill(Infinity);
        for (const { x, y, radius } of sites) {
          for (const { dx, dy, d } of poolDisc(radius)) {
            pooled[(y + dy) * width + x + dx] = -1 + d / radius;
          }
        }
        buildWetland(state, poolBands, random, {
          wetness: (x, y) => {
            const slope = pooled[y * width + x] ?? Infinity;
            return slope === Infinity
              ? 1
              : (1 - roughness) * slope + rough(x, y);
          },
          deepen: false,
        });
      }
      for (let at = 0; at < zone.length; ++at) {
        const x = at % width;
        const y = Math.floor(at / width);
        if (
          zone[at] === 1 &&
          grid.get(x, y) === base &&
          reserved[at] === Reserve.None
        ) {
          grid.set(x, y, mudTile);
        }
      }
      return {};
    },
  );
}
