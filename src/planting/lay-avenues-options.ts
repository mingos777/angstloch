import type { Range } from '../core/range';
import type { TileValue } from '../core/tile-value';

/** Options of `layAvenues`. */
export interface LayAvenuesOptions {
  /** How many tiles lie between two trees of a row, a `Range` of whole numbers of at least 0, drawn once for each road, so that its trees stand evenly. 0 gives an unbroken row, such as a hedge. Defaults to `{ min: 2, max: 3 }`. */
  spacing?: Range;
  /** Whether the trees stand along both sides of a road, or along one, picked at random for each. Defaults to `'both'`. */
  sides?: 'one' | 'both';
  /** Which roads get trees: `'main'` for the main streets of `layStreets`, `'all'` for its lanes too, and for the roads and paths of `layRoads` and `layClearingPaths`, which count as lanes. Defaults to `'all'`. */
  roads?: 'main' | 'all';
  /** The chance, from 0 to 1, that a road gets trees at all. Defaults to 1. */
  chance?: number;
  /** Where the trees stand: `'verge'`, on the free ground beside the road, or `'road'`, on the outer tiles of the road itself, where it is wide enough to keep a way past them: 3 tiles for both sides, 2 for one. Defaults to `'verge'`. */
  on?: 'verge' | 'road';
  /** With `on: 'verge'`, how many tiles of ground lie between the road and the trees, a whole number of at least 0. Defaults to 0. */
  setback?: number;
  /** The tile to plant: any `Tile` value, or a tile of the game's own (a `TileValue`), such as a hedge or a lamp post. Defaults to `Tile.Tree`. */
  tile?: TileValue;
}
