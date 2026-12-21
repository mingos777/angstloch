import type { Random } from '../core/random';
import { Tile } from '../core/tile';
import { createFractalNoise } from '../noise/create-fractal-noise';
import { createSimplexNoise } from '../noise/create-simplex-noise';
import type { NoiseFunction } from '../noise/noise-function';
import { transformNoise } from '../noise/transform-noise';
import type { MapStep } from '../pipeline/map-step';
import { step } from '../pipeline/step';
import { assertNoiseLevel } from './assert-noise-level';
import { assertWetlandBands } from './assert-wetland-bands';
import { buildWetland } from './build-wetland';
import type { FloodSwampOptions } from './flood-swamp-options';
import type { WetlandBands } from './wetland-bands';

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
  const bands: WetlandBands = {
    deepLevel,
    reedLevel,
    waterLevel,
    mudLevel,
    reedDensity,
    standingTrees,
    deadTrees,
    treeTile,
    deepTile,
    shallowTile,
    reedTile,
    mudTile,
    deadTreeTile,
  };
  assertWetlandBands(bands);
  const {
    level: patchLevel = -0.35,
    scaleX: patchScaleX = 25,
    scaleY: patchScaleY = 25,
  } = mudPatches;
  assertNoiseLevel('mudPatches.level', patchLevel);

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
    const noise = buildNoise(random);
    // built even with the patches off, so that the patch options never change
    // the random numbers the rest of the swamp draws
    const patchNoise = buildPatchNoise(random);
    buildWetland(state, bands, random, {
      wetness: (x, y) => noise(x + 0.5, y + 0.5),
      // water already there, such as the bank of a stream, deepens in the
      // deep band, so that a pool swallows the stream
      deepen: true,
      dryMud: (x, y) => patchNoise(x + 0.5, y + 0.5) < patchLevel,
    });
    return {};
  });
}
