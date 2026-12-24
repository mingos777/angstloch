import type { Range } from '../core/range';
import type { TileValue } from '../core/tile-value';
import type { AreaSpec } from '../pipeline/area-spec';
import type { RoomTemplate } from '../rooms/templates/room-template';

/** Options of `placeGraves`. */
export interface PlaceGravesOptions {
  /** How many tiles lie between two graves of a row, a whole number of at least 1. Defaults to 1. */
  gap?: number;
  /** The width of the passage between two rows, in whole tiles of at least 1. Defaults to 1. */
  passage?: number;
  /** The chance, from 0 to 1, that the rows of a block, or of a side of a road, stand in pairs, back to back, with a passage between the pairs. Defaults to 0. */
  double?: number;
  /** The chance, from 0 to 1, that a grave starts a family plot: a run of 2 or 3 graves that touch, along the row. The graves after it are back in line. Defaults to 0. */
  family?: number;
  /** The chance, from 0 to 1, that a grave stands a tile off its place, along its row, so that the passages stay clear. 0 is a fully regular grid. Defaults to 0. */
  irregularity?: number;
  /** The chance, from 0 to 1, that a place in a row holds a grave. Lower values make an old, gappy churchyard. Defaults to 0.9. */
  fill?: number;
  /** The chance, from 0 to 1, that a block has an empty end, a quarter to a half of its length, with room for new graves. Defaults to 0.3. */
  unfinished?: number;
  /** How many rows of graves lie along each side of a road on a map without blocks, a `Range` of whole numbers of at least 0, drawn for each side. Not used on a map with blocks, whose rows fill them. Defaults to `{ min: 2, max: 4 }`. */
  rows?: Range;
  /** How many tiles are kept clear of graves next to walls, buildings, gates, hedges and the edge of the map, corners included, a whole number of at least 0. Defaults to 1. */
  clearance?: number;
  /** The chance, from 0 to 1, that a place in a row that holds no grave holds a tree, those of an empty end included. Never a passage or a gap, so no tree blocks the way to a grave. Defaults to 0.1. */
  trees?: number;
  /** The tile of those trees: any `Tile` value, or a tile of the game's own (a `TileValue`). Defaults to `Tile.Tree`. */
  treeTile?: TileValue;
  /** The tile of a grave: any `Tile` value, or a tile of the game's own (a `TileValue`). Defaults to `Tile.Grave`. */
  tile?: TileValue;
  /** Room templates for the buildings of a graveyard, such as a chapel, placed before the graves, which leave room round them: along the paths, each copy with an entrance (an `Exit` or `Door` that leads outside) that faces one, `setback` tiles of open ground away. The fields of the dungeons and the forest (`positions`, `areas`, `positionAccuracy`, `clearing`, `chance`, `margin`, `buildOn`) and the `placement` in a square are rejected. Defaults to none. */
  templates?: RoomTemplate[];
  /** The chance, from 0 to 1, that an `Exit` cell of a template is a `Door` rather than a plain gap of `Floor`. Defaults to 0.5. */
  doorChance?: number;
  /** The size of the part of the map that takes graves and templates. Defaults to the whole map. A smaller area goes on a random spot, which may cover anything; it cuts the rows off and does not shift them. */
  area?: AreaSpec;
  /** How many areas take graves and templates, each its own copies, a `Range` of whole numbers of at least 0. One is picked. Defaults to `{ min: 1, max: 1 }`, or to every open plot with `area.plots`. */
  count?: Range;
}
