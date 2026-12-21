import { assertFraction } from '../core/assert-fraction';
import { assertTile } from '../core/assert-tile';
import type { Random } from '../core/random';
import { Tile } from '../core/tile';
import { createFractalNoise } from '../noise/create-fractal-noise';
import { createSimplexNoise } from '../noise/create-simplex-noise';
import type { NoiseFunction } from '../noise/noise-function';
import { transformNoise } from '../noise/transform-noise';
import { isFree } from '../pipeline/is-free';
import type { MapStep } from '../pipeline/map-step';
import { Reserve } from '../pipeline/reserve';
import { step } from '../pipeline/step';
import type { FloodSwampOptions } from './flood-swamp-options';

/** Throws a `RangeError` unless the value is a noise level, from -1 to 1. */
function assertLevel(name: string, value: number): void {
  if (!(value >= -1 && value <= 1)) {
    throw new RangeError(
      `${name} must be between -1 and 1, got ${String(value)}`,
    );
  }
}

/**
 * A step that floods the map into a swamp. Noise decides how wet each tile
 * is: below `deepLevel` it is deep water, up to `waterLevel` shallow water
 * with reeds on its fringe, and up to `mudLevel` mud. A second noise lays
 * patches of mud on the dry ground beyond. Water floods every free
 * tile (the base tile and ground cover), and the trees on it drown, but some
 * stay standing in the shallow water, alive or dead. Mud covers only the base
 * tile, so the trees on it stay. Shallow water that is there already, such
 * as the bank of a stream, deepens in the deep band, so that a pool swallows
 * a stream laid before. Nothing it lays is prunable. It adds no
 * extras. Run it after `plantTrees`. Throws a `RangeError` at once for a bad
 * option.
 */
export function floodSwamp(options: FloodSwampOptions = {}): MapStep {
  const {
    scaleX = 40,
    scaleY = 40,
    rotation = 0,
    octaves = 3,
    persistence = 0.5,
    lacunarity = 2,
    deepLevel = -0.55,
    reedLevel = -0.35,
    waterLevel = -0.15,
    mudLevel = 0.15,
    mudPatches = {},
    reedDensity = 0.2,
    standingTrees = 0.5,
    deadTrees = 0.3,
    treeTile = Tile.Tree,
    deepTile = Tile.DeepWater,
    shallowTile = Tile.ShallowWater,
    reedTile = Tile.Reeds,
    mudTile = Tile.Mud,
    deadTreeTile = Tile.DeadTree,
  } = options;
  const levels = { deepLevel, reedLevel, waterLevel, mudLevel };
  for (const [name, value] of Object.entries(levels)) {
    assertLevel(name, value);
  }
  const order = Object.entries(levels);
  for (let i = 1; i < order.length; ++i) {
    const [lowName, low] = order[i - 1] as [string, number];
    const [highName, high] = order[i] as [string, number];
    if (low > high) {
      throw new RangeError(
        `${lowName} (${String(low)}) must not exceed ${highName} (${String(high)})`,
      );
    }
  }
  const {
    level: patchLevel = -0.35,
    scaleX: patchScaleX = 25,
    scaleY: patchScaleY = 25,
  } = mudPatches;
  assertLevel('mudPatches.level', patchLevel);
  assertFraction('reedDensity', reedDensity);
  assertFraction('standingTrees', standingTrees);
  assertFraction('deadTrees', deadTrees);
  const tiles = {
    treeTile,
    deepTile,
    shallowTile,
    reedTile,
    mudTile,
    deadTreeTile,
  };
  for (const [name, value] of Object.entries(tiles)) {
    assertTile(name, value);
  }

  const buildNoise = (random: Random): NoiseFunction =>
    transformNoise(
      options.noise ??
        createFractalNoise(createSimplexNoise(random), {
          octaves,
          persistence,
          lacunarity,
        }),
      { scaleX, scaleY, rotation },
    );
  const buildPatchNoise = (random: Random): NoiseFunction =>
    transformNoise(
      createFractalNoise(createSimplexNoise(random), {
        octaves,
        persistence,
        lacunarity,
      }),
      { scaleX: patchScaleX, scaleY: patchScaleY, rotation },
    );
  // build them once to throw for a bad scale, rotation or fractal option now
  buildNoise(() => 0);
  buildPatchNoise(() => 0);

  return step('floodSwamp', {}, (state, { random }) => {
    const { grid, base, prunable, reserved } = state;
    const noise = buildNoise(random);
    // built even with the patches off, so that the patch options never change
    // the random numbers the rest of the swamp draws
    const patchNoise = buildPatchNoise(random);
    for (let y = 0; y < grid.height; ++y) {
      for (let x = 0; x < grid.width; ++x) {
        const at = y * grid.width + x;
        const level = noise(x + 0.5, y + 0.5);
        const tile = grid.get(x, y);
        if (level >= mudLevel) {
          if (
            patchNoise(x + 0.5, y + 0.5) < patchLevel &&
            tile === base &&
            reserved[at] === Reserve.None
          ) {
            grid.set(x, y, mudTile);
          }
          continue;
        }
        if (level >= waterLevel) {
          if (tile === base && reserved[at] === Reserve.None) {
            grid.set(x, y, mudTile);
          }
          continue;
        }
        if (!isFree(state, x, y)) {
          // water already there, such as the bank of a stream, deepens in
          // the deep band, so that a pool swallows the stream
          if (
            level < deepLevel &&
            tile === shallowTile &&
            reserved[at] === Reserve.None
          ) {
            grid.set(x, y, deepTile);
          }
          continue;
        }
        prunable[at] = 0;
        if (level < deepLevel) {
          grid.set(x, y, deepTile);
        } else if (tile === treeTile && random() < standingTrees) {
          if (random() < deadTrees) {
            grid.set(x, y, deadTreeTile);
          }
        } else if (level >= reedLevel && random() < reedDensity) {
          grid.set(x, y, reedTile);
        } else {
          grid.set(x, y, shallowTile);
        }
      }
    }
    return {};
  });
}
