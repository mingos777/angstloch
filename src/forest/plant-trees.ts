import { assertFraction } from '../core/assert-fraction';
import { assertTile } from '../core/assert-tile';
import { assertRange } from '../core/assert-range';
import type { Area } from '../core/area';
import type { Range } from '../core/range';
import type { Random } from '../core/random';
import { Tile } from '../core/tile';
import { createFractalNoise } from '../noise/create-fractal-noise';
import { createSimplexNoise } from '../noise/create-simplex-noise';
import type { NoiseFunction } from '../noise/noise-function';
import { transformNoise } from '../noise/transform-noise';
import type { AreaSpec } from '../pipeline/area-spec';
import { assertAreaSpec } from '../pipeline/assert-area-spec';
import type { MapState } from '../pipeline/map-state';
import type { MapStep } from '../pipeline/map-step';
import { placeAreas } from '../pipeline/place-areas';
import { Reserve } from '../pipeline/reserve';
import { step } from '../pipeline/step';
import { createOpeningCheck } from '../planting/create-opening-check';
import type { Hedge } from '../planting/hedge';
import type { PlantTreesOptions } from './plant-trees-options';

/**
 * A step that plants ground cover: noise decides how thick it is, and every
 * tile that still holds the base tile gets the planted tile with that chance.
 * Planted tiles are marked prunable, so that later steps can clear a verge
 * around what they lay. It adds no extras.
 *
 * For woods, run it first, since a step that runs before it gets no verge. With
 * an `area` it plants part of the map, or the `plots` that earlier steps
 * marked, and may come last. It plants no reserved tile, none in an opening of
 * the `hedges`, and none straight in front of one, of a door or of a gate. All
 * the areas share one noise, sampled where they are on the map. Throws a
 * `RangeError` at once for a bad option.
 */
export function plantTrees(
  options: PlantTreesOptions = {},
): MapStep<{ hedges?: Hedge[] }> {
  const {
    scaleX = 40,
    scaleY = 40,
    rotation = 0,
    octaves = 1,
    persistence = 0.2,
    lacunarity = 1,
    density = { min: 0, max: 0.25 },
    tile = Tile.Tree,
    area = {},
    count,
  } = options;
  assertFraction('density.min', density.min);
  assertFraction('density.max', density.max);
  if (density.min > density.max) {
    throw new RangeError(
      `density.min (${String(density.min)}) must not exceed density.max (${String(density.max)})`,
    );
  }
  assertTile('tile', tile);
  if (count) {
    assertRange('count', count, 0);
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
  // build it once to throw for a bad scale, rotation or fractal option now
  buildNoise(() => 0);

  return step<{ hedges?: Hedge[] }>(
    'plantTrees',
    {
      validate: (state) => {
        assertAreaSpec(area, count, state.grid.width, state.grid.height);
      },
    },
    (state, { random }) => {
      const { grid, base, prunable, reserved } = state;
      const noise = buildNoise(random);
      const blocksOpening = createOpeningCheck(
        state,
        1,
        (state.hedges ?? []).flatMap(({ openings, splitOpening }) =>
          splitOpening ? [...openings, splitOpening] : openings,
        ),
      );
      for (const box of pickBoxes(state, random, area, count)) {
        for (let y = box.y; y < box.y + box.height; ++y) {
          for (let x = box.x; x < box.x + box.width; ++x) {
            const at = y * grid.width + x;
            if (grid.get(x, y) !== base || reserved[at] !== Reserve.None) {
              continue;
            }
            // the noise from -1 to 1 becomes a position between the two densities
            const level =
              (Math.max(-1, Math.min(1, noise(x + 0.5, y + 0.5))) + 1) / 2;
            const chance = density.min + (density.max - density.min) * level;
            if (random() < chance && !blocksOpening({ x, y })) {
              grid.set(x, y, tile);
              prunable[at] = 1;
            }
          }
        }
      }
      return {};
    },
  );
}

/** The boxes to plant. One copy on the whole map draws no random numbers, so that a forest without an `area` is the one its seed always made. */
function pickBoxes(
  state: MapState,
  random: Random,
  area: AreaSpec,
  count: Range | undefined,
): Area[] {
  const { width, height } = state.grid;
  const wholeMap =
    !area.plots &&
    (area.width?.min ?? width) === width &&
    (area.height?.min ?? height) === height;
  if (wholeMap && (count?.min ?? 1) === 1) {
    return [{ x: 0, y: 0, width, height }];
  }
  return placeAreas(state, random, area, count, {
    // only untouched ground is planted, so an area may cover anything
    overlap: true,
    step: 'plantTrees',
  });
}
