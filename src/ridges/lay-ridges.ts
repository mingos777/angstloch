import { assertFraction } from '../core/assert-fraction';
import { assertTile } from '../core/assert-tile';
import { assertWholeNumber } from '../core/assert-whole-number';
import type { Random } from '../core/random';
import { Tile } from '../core/tile';
import { createFractalNoise } from '../noise/create-fractal-noise';
import { createSimplexNoise } from '../noise/create-simplex-noise';
import type { NoiseFunction } from '../noise/noise-function';
import { transformNoise } from '../noise/transform-noise';
import type { MapStep } from '../pipeline/map-step';
import { step } from '../pipeline/step';
import { buildRidges } from './build-ridges';
import type { LayRidgesOptions } from './lay-ridges-options';

/**
 * A step that lays ridges of rock: winding crests where a noise crosses 0,
 * broken into pieces by a second noise. Rock goes only on free ground (the
 * base tile or ground cover, unreserved), `clearance` tiles off anything else,
 * so the step may run after roads, streams and templates and keeps off them.
 * It adds no extras: the rock is in the grid, as `Tile.Stone` by default. Throws a `RangeError` at once
 * for a bad option, and before the first attempt for a `tile` that is the base
 * tile of the map.
 */
export function layRidges(options: LayRidgesOptions = {}): MapStep {
  const {
    scaleX = 30,
    scaleY = 30,
    rotation = 0,
    octaves = 1,
    persistence = 0.5,
    lacunarity = 2,
    thickness = 0.12,
    gaps = 0.4,
    gapScale = 10,
    minLength = 4,
    clearance = 1,
    tile = Tile.Stone,
  } = options;
  assertFraction('thickness', thickness);
  assertFraction('gaps', gaps);
  assertWholeNumber('minLength', minLength, 1);
  assertWholeNumber('clearance', clearance, 0);
  assertTile('tile', tile);
  if (!(gapScale > 0 && Number.isFinite(gapScale))) {
    throw new RangeError(
      `gapScale must be a positive number, got ${String(gapScale)}`,
    );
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
  const buildGapNoise = (random: Random): NoiseFunction =>
    transformNoise(createSimplexNoise(random), {
      scaleX: gapScale,
      scaleY: gapScale,
    });
  // build it once to throw for a bad scale, rotation or fractal option now
  buildNoise(() => 0);

  return step(
    'layRidges',
    {
      validate: ({ base }) => {
        if (base === tile) {
          throw new RangeError(
            `tile (${String(tile)}) must differ from the base tile of the map`,
          );
        }
      },
    },
    (state, { random }) => {
      buildRidges(state, {
        noise: buildNoise(random),
        gapNoise: buildGapNoise(random),
        thickness,
        gaps,
        minLength,
        clearance,
        tile,
      });
      return {};
    },
  );
}
