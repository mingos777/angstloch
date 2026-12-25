import type { Range } from '../core/range';
import type { TileValue } from '../core/tile-value';
import type { AreaSpec } from '../pipeline/area-spec';
import type { CrossPaths } from './cross-paths';

/** Options of `plantVineyard`. */
export interface PlantVineyardOptions {
  /** The direction of the rows in degrees, clockwise from east: 0 runs them across the map, 90 down it. Any number goes, and 180 is the same as 0. `'random'` draws one for each field. Defaults to `'random'`. */
  angle?: number | 'random';
  /** How far the rows may turn away from the `angle` in a slow wave over the field, in degrees either way, a `Range` of numbers from 0 to 30. One is drawn for each field, whose rows all share the curve. 0 keeps them straight. The curve is held within 45 degrees of the axis the rows run along, across the map or down it, so a field close to 45 degrees curves mostly one way. Defaults to `{ min: 0, max: 8 }`. */
  bend?: Range;
  /** The width of the path between two rows, in whole tiles of at least 1. Defaults to 1. */
  passage?: number;
  /** How the creatures of the game move, which decides what stops them at a slanted row, where it steps sideways: `'chebyshev'`, in 8 directions, puts one more vine there, so that none slips through the corner, and `'manhattan'`, in 4, keeps the rows one tile thick. Defaults to `'chebyshev'`. */
  movement?: 'chebyshev' | 'manhattan';
  /** Breaks through all the rows at intervals, which make straight paths across them, so that nobody has to walk a whole row to change paths. `false` makes none. Defaults to `{}`, the defaults of `CrossPaths`. */
  crossPaths?: CrossPaths | false;
  /** How many tiles are kept clear of vines round the edge of a field, so that every path can be entered from its ends, a whole number of at least 1. Defaults to 1. */
  headland?: number;
  /** How many tiles are kept clear of vines round buildings, walls and squares such as a farmyard, corners included, so that one can walk round them, a whole number of at least 0. Roads, hedges and water do not count. Defaults to 1. */
  clearance?: number;
  /** The chance, from 0 to 1, that a tile of a row holds a vine. A missing one is a gap to slip through. Defaults to 0.95. */
  fill?: number;
  /** The tile to plant: any `Tile` value, or a tile of the game's own (a `TileValue`). Defaults to `Tile.Vine`. */
  tile?: TileValue;
  /** The size of the field, or the kinds of plot to plant, such as `{ plots: ['garden'] }`. Defaults to the whole map. A smaller area goes on a random spot, which may cover anything, since only free ground is planted. */
  area?: AreaSpec;
  /** How many fields to plant, each with rows of its own, a `Range` of whole numbers of at least 0. One is picked. Defaults to `{ min: 1, max: 1 }`, or to every open plot with `area.plots`. */
  count?: Range;
}
