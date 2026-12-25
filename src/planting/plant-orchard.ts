import { assertFraction } from '../core/assert-fraction';
import { assertTile } from '../core/assert-tile';
import { assertWholeNumber } from '../core/assert-whole-number';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { assertAreaSpec } from '../pipeline/assert-area-spec';
import type { MapStep } from '../pipeline/map-step';
import { placeAreas } from '../pipeline/place-areas';
import { step } from '../pipeline/step';
import { createClearanceCheck } from './create-clearance-check';
import { createGroundCheck } from './create-ground-check';
import { fillRow } from './fill-row';
import { findGridRows } from './find-grid-rows';
import { plantCrop } from './plant-crop';
import type { Hedge } from './hedge';
import type { PlantOrchardOptions } from './plant-orchard-options';

/**
 * A step that plants an orchard: trees in a straight grid that fills its field,
 * which is the whole map, an `area` of it, or each of the `plots` that earlier
 * steps marked. The rows run along the longer side of the field, with their
 * trees in line, `gap` tiles apart, and a `passage` between two rows. `fill`
 * leaves places empty, and by the chance `irregularity` a tree stands a tile
 * off its place, along its row, so that no passage is ever blocked.
 *
 * Trees go on free ground only, and never in an opening of the `hedges`, nor
 * within 2 tiles straight in front of one, of a door or of a gate. They keep
 * `clearance` tiles off buildings, walls and squares. What is in the way leaves a hole in a row and shifts nothing. Ground cover that stands
 * in a passage or a gap is left there.
 *
 * It adds no extras. The trees are ground cover, like those of `plantTrees`: a
 * later road clears them from its verge, and a later step may build over them.
 * Throws a `RangeError` at once for a bad option.
 */
export function plantOrchard(
  options: PlantOrchardOptions = {},
): MapStep<{ hedges?: Hedge[] }> {
  const {
    gap = 1,
    passage = 2,
    fill = 0.9,
    irregularity = 0,
    clearance = 1,
    tile = Tile.Tree,
    area = {},
    count,
  } = options;
  assertWholeNumber('gap', gap, 1);
  assertWholeNumber('passage', passage, 1);
  assertWholeNumber('clearance', clearance, 0);
  assertFraction('fill', fill);
  assertFraction('irregularity', irregularity);
  assertTile('tile', tile);

  return step<{ hedges?: Hedge[] }>(
    'plantOrchard',
    {
      validate: (state) => {
        assertAreaSpec(area, count, state.grid.width, state.grid.height);
      },
    },
    (state, { random }) => {
      const { width } = state.grid;
      const isGround = createGroundCheck(state);
      const isClear = createClearanceCheck(state, clearance);
      const isOpen = (spot: Point) => isGround(spot) && isClear(spot);
      const toPoint = (at: number): Point => ({
        x: at % width,
        y: Math.floor(at / width),
      });

      // every field is drawn before any is planted, since the check reads the map
      const trees = placeAreas(state, random, area, count, {
        // only free ground is planted, so a field may cover anything
        overlap: true,
        step: 'plantOrchard',
      })
        .flatMap((field) =>
          findGridRows(
            field,
            width,
            random,
            { gap, passage, double: 0, unfinished: 0 },
            isOpen,
          ),
        )
        .flatMap(
          (row) =>
            fillRow(row, random, { family: 0, irregularity, fill }, (at) =>
              isOpen(toPoint(at)),
            ).filled,
        );
      for (const spot of trees.map(toPoint)) {
        plantCrop(state, spot, tile);
      }
      return {};
    },
  );
}
