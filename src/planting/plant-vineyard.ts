import { assertFraction } from '../core/assert-fraction';
import { assertRange } from '../core/assert-range';
import { assertTile } from '../core/assert-tile';
import { assertWholeNumber } from '../core/assert-whole-number';
import { randomInt } from '../core/random-int';
import { Tile } from '../core/tile';
import { assertAreaSpec } from '../pipeline/assert-area-spec';
import type { MapStep } from '../pipeline/map-step';
import { placeAreas } from '../pipeline/place-areas';
import { step } from '../pipeline/step';
import { createClearanceCheck } from './create-clearance-check';
import { createGroundCheck } from './create-ground-check';
import { findVineRows } from './find-vine-rows';
import type { Hedge } from './hedge';
import { plantCrop } from './plant-crop';
import type { PlantVineyardOptions } from './plant-vineyard-options';
import { trimArea } from './trim-area';

/** The most degrees that rows may turn away from their angle. */
const MAX_BEND = 30;

/**
 * A step that plants a vineyard: solid rows of vines at any `angle`, with a
 * path, `passage` tiles wide, between two rows. They fill their field, which is
 * the whole map, an `area` of it, or each of the `plots` that earlier steps
 * marked, but for a `headland` round its edge, from which every path can be
 * entered. The angle is drawn for each field, and so is the `bend`, how far its
 * rows curve away from it in one slow wave that they all share. `fill` leaves gaps in the rows.
 * With a `movement` of `'chebyshev'` a slanted row is closed at its corners too.
 * `crossPaths` break all the rows at intervals, straight across them.
 *
 * Vines go on free ground only, and never in an opening of the `hedges`, nor
 * within 2 tiles straight in front of one, of a door or of a gate. They keep
 * `clearance` tiles off buildings, walls and squares. What is in the way leaves a hole in a row and shifts nothing. Ground cover that stands
 * in a path or on the headland is left there.
 *
 * It adds no extras. The vines are ground cover, like the trees of
 * `plantTrees`: a later road clears them from its verge, and a later step may
 * build over them. Throws a `RangeError` at once for a bad option.
 */
export function plantVineyard(
  options: PlantVineyardOptions = {},
): MapStep<{ hedges?: Hedge[] }> {
  const {
    angle = 'random',
    bend = { min: 0, max: 8 },
    passage = 1,
    movement = 'chebyshev',
    crossPaths = {},
    headland = 1,
    clearance = 1,
    fill = 0.95,
    tile = Tile.Vine,
    area = {},
    count,
  } = options;
  if (angle !== 'random' && !Number.isFinite(angle)) {
    throw new RangeError(
      `angle must be a finite number of degrees or 'random', got ${String(angle)}`,
    );
  }
  // written so that NaN fails too
  if (!(bend.min >= 0 && bend.min <= bend.max && bend.max <= MAX_BEND)) {
    throw new RangeError(
      `bend must be a range within 0 and ${String(MAX_BEND)} degrees, got ${String(bend.min)} to ${String(bend.max)}`,
    );
  }
  assertWholeNumber('passage', passage, 1);
  if (!['chebyshev', 'manhattan'].includes(movement)) {
    throw new RangeError(
      `movement must be one of chebyshev, manhattan, got ${movement}`,
    );
  }
  const breaks = crossPaths && {
    spacing: crossPaths.spacing ?? { min: 12, max: 18 },
    width: crossPaths.width ?? { min: 1, max: 1 },
  };
  if (breaks) {
    assertRange('crossPaths.spacing', breaks.spacing, 1);
    assertRange('crossPaths.width', breaks.width, 1);
  }
  assertWholeNumber('headland', headland, 1);
  assertWholeNumber('clearance', clearance, 0);
  assertFraction('fill', fill);
  assertTile('tile', tile);

  return step<{ hedges?: Hedge[] }>(
    'plantVineyard',
    {
      validate: (state) => {
        assertAreaSpec(area, count, state.grid.width, state.grid.height);
      },
    },
    (state, { random }) => {
      const isOpen = createGroundCheck(state);
      const isClear = createClearanceCheck(state, clearance);
      // every field is drawn before any is planted, since the check reads the map
      const vines = placeAreas(state, random, area, count, {
        // only free ground is planted, so a field may cover anything
        overlap: true,
        step: 'plantVineyard',
      }).flatMap((field) => {
        const degrees = angle === 'random' ? random() * 180 : angle;
        const turn = bend.min + random() * (bend.max - bend.min);
        const phase = random();
        const drawn = breaks
          ? {
              spacing: randomInt(
                random,
                breaks.spacing.min,
                breaks.spacing.max,
              ),
              width: randomInt(random, breaks.width.min, breaks.width.max),
            }
          : undefined;
        const { x, y, width, height } = trimArea(field, isOpen);
        const inside = {
          x: x + headland,
          y: y + headland,
          width: width - 2 * headland,
          height: height - 2 * headland,
        };
        if (inside.width < 1 || inside.height < 1) {
          return [];
        }
        return (
          findVineRows(inside, {
            angle: degrees,
            bend: turn > 0 ? { degrees: turn, phase } : undefined,
            passage,
            closed: movement === 'chebyshev',
            breaks: drawn,
          })
            .flat()
            // the headland is measured from what shuts the field in, clearance or not
            .filter((spot) => isOpen(spot) && random() < fill && isClear(spot))
        );
      });
      for (const spot of vines) {
        plantCrop(state, spot, tile);
      }
      return {};
    },
  );
}
