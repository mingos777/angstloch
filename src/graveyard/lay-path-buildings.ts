import type { Area } from '../core/area';
import type { Point } from '../core/point';
import type { Random } from '../core/random';
import type { MapState } from '../pipeline/map-state';
import type { RoomTemplate } from '../rooms/templates/room-template';
import type { LaidBuilding } from '../town/lay-buildings';
import { layTemplateBuildings } from '../town/lay-template-buildings';

/** Where `layPathBuildings` builds. */
export interface PathGroundRules {
  /** The part of the map the buildings lie in. The paths they face may lie outside it. */
  area: Area;
  /** The check of `createClearCheck`. */
  isClear: (tile: Point, reach: number) => boolean;
}

/**
 * Lays the templates along the paths, with an entrance that faces a path, over
 * the template's `setback` tiles of open ground, as `layTemplateBuildings` does
 * in a town. They stand on tiles that are free, and a tile clear of whatever
 * `isClear` tells, each other included. Throws a `TemplatePlacementError` for a
 * copy that finds no spot, before it changes the map for that copy.
 */
export function layPathBuildings(
  state: MapState,
  random: Random,
  templates: readonly RoomTemplate[],
  doorChance: number,
  { area, isClear }: PathGroundRules,
): LaidBuilding[] {
  const tiles = state.grid.width * state.grid.height;
  return layTemplateBuildings(
    state,
    random,
    templates,
    doorChance,
    new Int32Array(tiles).fill(-1),
    // `isClear` keeps them off the walls
    new Uint8Array(tiles),
    0,
    [],
    (x, y) =>
      x < area.x ||
      y < area.y ||
      x >= area.x + area.width ||
      y >= area.y + area.height ||
      !isClear({ x, y }, 1),
  );
}
