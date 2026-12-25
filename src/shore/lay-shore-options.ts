import type { Range } from '../core/range';
import type { TileValue } from '../core/tile-value';
import type { Verge } from '../roads/verge';

/**
 * Options of `layShore`, with the verge that is kept clear of trees behind the
 * sand, whose fields are listed here as well (`clearance`, `falloff`,
 * `distance`).
 */
export interface LayShoreOptions extends Verge {
  /** The side of the map the sea is on, in degrees clockwise from east: 0 is the right, 90 the bottom, and 45 the bottom right corner. A stream with the same angle flows towards the sea. `random` picks an angle. Defaults to `random`. */
  angle?: number | 'random';
  /** How far the sea reaches into the map from its side, as a `Range` of fractions of the way across, above 0 and below 1. The bays and headlands stray from there to both sides. Defaults to `{ min: 0.25, max: 0.4 }`. */
  reach?: Range;
  /** How much the waterline winds, from 0 (straight) to 1 (its bays and headlands may stray up to 12 tiles, less when the sea or the land is narrower than that). Defaults to 0.5. */
  windiness?: number;
  /** Width in tiles of the shallow water along the land, a `Range` of whole numbers of at least 0. It drifts between the two along the coast. Defaults to `{ min: 2, max: 4 }`. */
  shoreWidth?: Range;
  /** Width in tiles of the sand along the water, a `Range` of whole numbers of at least 0. It drifts between the two along the coast, and a `min` of 0 lets the land meet the water here and there. Defaults to `{ min: 1, max: 4 }`. */
  sandWidth?: Range;
  /** The tile for the shallow water of the sea. Defaults to `Tile.ShallowWater`. */
  shallowTile?: TileValue;
  /** The tile for the deep water of the sea. Defaults to `Tile.DeepWater`. */
  deepTile?: TileValue;
  /** The tile for the sand. Defaults to `Tile.Sand`. */
  sandTile?: TileValue;
}
