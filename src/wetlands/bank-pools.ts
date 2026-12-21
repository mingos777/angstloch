import type { Range } from '../core/range';
import type { TileValue } from '../core/tile-value';

/**
 * Pools of standing water in the mud of `floodBanks`, apart from the streams.
 * A pool is a ragged disc of water with a deep core, shallow water with reeds
 * on its fringe, and trees left standing in it, alive or dead.
 */
export interface BankPools {
  /** How many pools to lay on the map, a range of whole numbers of at least 0. Fewer are laid when the mud has no room for them. Defaults to `{ min: 0, max: 0 }`, no pools. */
  count?: Range;
  /** The radius of a pool in tiles, a range of whole numbers of at least 1, picked for each pool. Defaults to `{ min: 2, max: 4 }`. */
  size?: Range;
  /** The wetness, from -1 to 0, below which the water of a pool is deep. The wetness of a pool is -1 in its middle and rises to 0 at its rim, mixed with the noise of the step by its `roughness`. Defaults to -0.5. */
  deepLevel?: number;
  /** The wetness from which reeds may grow in a pool: the shallow water from here up to the rim is the fringe of the reeds. From `deepLevel` to 0. Defaults to -0.2. */
  reedLevel?: number;
  /** The chance of a reed on a tile of the fringe, from 0 to 1. Defaults to 0.2. */
  reedDensity?: number;
  /** The chance that a tree on a tile flooded to shallow water stays standing, from 0 to 1. The rest drown, and so do all the trees in deep water. Defaults to 0.5. */
  standingTrees?: number;
  /** The share of the standing trees that are dead, from 0 to 1. Defaults to 0.3. */
  deadTrees?: number;
  /** The tile of the trees that flood: a tile that holds it is a tree. Defaults to `Tile.Tree`. */
  treeTile?: TileValue;
  /** The tile of deep water. Defaults to `Tile.DeepWater`. */
  deepTile?: TileValue;
  /** The tile of shallow water. Defaults to `Tile.ShallowWater`. */
  shallowTile?: TileValue;
  /** The tile of reeds. Defaults to `Tile.Reeds`. */
  reedTile?: TileValue;
  /** The tile of a dead tree. Defaults to `Tile.DeadTree`. */
  deadTreeTile?: TileValue;
}
