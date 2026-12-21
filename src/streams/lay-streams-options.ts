import type { TileValue } from '../core/tile-value';
import type { Verge } from '../roads/verge';
import type { StreamOptions } from './stream-options';

/**
 * Options of `layStreams`: `StreamOptions`, the tiles of the water, and the
 * verge that is kept clear of trees beside it, whose fields are listed here
 * as well (`clearance`, `falloff`, `distance`).
 */
export interface LayStreamsOptions extends StreamOptions, Verge {
  /** The tile for the shallow water of a stream. Defaults to `Tile.ShallowWater`. */
  shallowTile?: TileValue;
  /** The tile for the deep water of a stream. Defaults to `Tile.DeepWater`. */
  deepTile?: TileValue;
}
