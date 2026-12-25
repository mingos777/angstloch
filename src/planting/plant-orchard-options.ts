import type { Range } from '../core/range';
import type { TileValue } from '../core/tile-value';
import type { AreaSpec } from '../pipeline/area-spec';

/** Options of `plantOrchard`. */
export interface PlantOrchardOptions {
  /** How many tiles lie between two trees of a row, a whole number of at least 1. Defaults to 1. */
  gap?: number;
  /** The width of the passage between two rows, in whole tiles of at least 1. Defaults to 2, so that the rows can be told from the gaps. */
  passage?: number;
  /** How many tiles are kept clear of trees round buildings, walls and squares such as a farmyard, corners included, so that one can walk round them, a whole number of at least 0. Roads, hedges and water do not count. Defaults to 1. */
  clearance?: number;
  /** The chance, from 0 to 1, that a place in a row holds a tree. Lower values make an old, gappy orchard. Defaults to 0.9. */
  fill?: number;
  /** The chance, from 0 to 1, that a tree stands a tile off its place, along its row, so that the passages stay clear. 0 is a fully regular grid. Defaults to 0. */
  irregularity?: number;
  /** The tile to plant: any `Tile` value, or a tile of the game's own (a `TileValue`). Defaults to `Tile.Tree`. */
  tile?: TileValue;
  /** The size of the field, or the kinds of plot to plant, such as `{ plots: ['garden'] }`. Defaults to the whole map. A smaller area goes on a random spot, which may cover anything, since only free ground is planted. */
  area?: AreaSpec;
  /** How many fields to plant, each with a grid of its own, a `Range` of whole numbers of at least 0. One is picked. Defaults to `{ min: 1, max: 1 }`, or to every open plot with `area.plots`. */
  count?: Range;
}
