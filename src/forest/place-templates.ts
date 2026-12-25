import { isFree } from '../pipeline/is-free';
import type { MapStep } from '../pipeline/map-step';
import { Reserve } from '../pipeline/reserve';
import { reserveTile } from '../pipeline/reserve-tile';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { assertDistanceMetric } from '../core/assert-distance-metric';
import { pruneVerge } from '../roads/prune-verge';
import { assertForestTemplates } from './assert-forest-templates';
import { assertTemplateFits } from './assert-template-fits';
import { findTerrain } from './find-terrain';
import type { TerrainExtras } from './find-terrain';
import type { ForestTemplate } from './forest-template';
import { measureTerrainDistance } from './measure-terrain-distance';
import { placeForestTemplates } from './place-forest-templates';
import type { PlaceTemplatesOptions } from './place-templates-options';
import { templateTile } from './template-tile';

/**
 * A step that places templates: ruins, camps, boss arenas. A template with a
 * `clearing` is centered on a free clearing from the `clearings` of the state,
 * or gets a clearing of its own at a random spot, where its box is free of trees
 * and the trees thicken over its `margin`. Any other template goes to a random
 * spot and leaves the trees round it. A template with a `terrain` is drawn to it
 * as strongly as its `affinity` says, wherever the map has such ground (see
 * `findTerrain`), and one with a `clearing` too makes its own there. `Floor` and `Wall` cells are stamped,
 * `Unused` ones leave the map as it is. The stamped cells are reserved, so a
 * later step does not dig through them. It adds `templates`.
 *
 * A template goes only where none of its cells, other than `Unused` ones, lies
 * on a tile that something has been stamped on (road, water, another template),
 * but the unreserved tiles its `buildOn` lists and those of its `terrain`, so run it after the steps that
 * lay those, and after `plantTrees`. A copy
 * that finds no spot throws a `TemplatePlacementError`, which `pipeline` answers
 * with a new map. Throws a `RangeError` at once for a bad template, and for one
 * bigger than the map, which `pipeline` finds out before the first attempt.
 */
export function placeTemplates(
  options: PlaceTemplatesOptions,
): MapStep<TerrainExtras, { templates: ForestTemplate[] }> {
  const { templates } = options;
  assertForestTemplates(templates);
  assertDistanceMetric('distance', options.distance ?? 'chebyshev');

  return step<TerrainExtras, { templates: ForestTemplate[] }>(
    'placeTemplates',
    {
      adds: ['templates'],
      // no other map could make a template fit that is bigger than this one
      validate: ({ grid }) => {
        templates.forEach((template, index) => {
          assertTemplateFits(template, index, grid.width, grid.height);
        });
      },
    },
    (state, { random }) => {
      const { width, height } = state.grid;
      // a tile is free to build on if it is untouched ground or ground cover,
      // and nothing has reserved it
      const notFree = Uint8Array.from({ length: width * height }, (_, at) =>
        isFree(state, at % width, Math.floor(at / width)) ? 0 : 1,
      );
      // the terrain that each template is drawn to, if the map has it
      const terrains = templates.map(({ terrain, affinity = 1 }) => {
        const mask =
          terrain && affinity > 0 ? findTerrain(state, terrain) : undefined;
        return mask?.includes(1) ? mask : undefined;
      });
      // a template may also stand on the unreserved tiles of its buildOn, and
      // on its terrain
      const blocked = templates.map(({ buildOn = [] }, index) =>
        notFree.map((mark, at) => {
          const tile = state.grid.get(at % width, Math.floor(at / width));
          const allowed =
            terrains[index]?.[at] === 1 ||
            (state.reserved[at] === Reserve.None && buildOn.includes(tile));
          return mark && !allowed ? 1 : 0;
        }),
      );
      const footprints = placeForestTemplates(
        random,
        templates,
        state.clearings ?? [],
        width,
        height,
        blocked,
        terrains.map(
          (mask) => mask && measureTerrainDistance(mask, width, height),
        ),
      );
      for (const { placed, cells, margin } of footprints) {
        if (placed.ownClearing) {
          // the box is bare, and the trees thicken over the margin beyond it
          const box = new Uint8Array(width * height);
          for (let y = placed.y; y < placed.y + placed.height; ++y) {
            box.fill(
              1,
              y * width + placed.x,
              y * width + placed.x + placed.width,
            );
          }
          pruneVerge(
            state,
            box,
            { falloff: margin, distance: options.distance },
            random,
          );
        }
        cells.forEach((row, dy) => {
          row.forEach((cell, dx) => {
            const tile = templateTile(cell);
            if (tile !== undefined) {
              stampTile(state, placed.x + dx, placed.y + dy, tile);
              reserveTile(state, placed.x + dx, placed.y + dy, Reserve.Solid);
            }
          });
        });
      }
      return { templates: footprints.map(({ placed }) => placed) };
    },
  );
}
