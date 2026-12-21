import type { TileValue } from '../core/tile-value';

/**
 * The bands a wetness is cut into, with every option resolved: the levels
 * that part deep water, the fringe of the reeds, shallow water and mud from
 * the dry ground, the chances of the reeds and the standing trees, and the
 * tiles to lay. Shared by `floodSwamp` and the steps that flood like it.
 */
export interface WetlandBands {
  /** The wetness, from -1 to 1, below which the water is deep. */
  deepLevel: number;
  /** The wetness from which reeds may grow, up to `waterLevel`. */
  reedLevel: number;
  /** The waterline: the wetness below which the ground is under water. */
  waterLevel: number;
  /** The wetness below which the ground above the waterline is mud. */
  mudLevel: number;
  /** The chance of a reed on a tile of the fringe, from 0 to 1. */
  reedDensity: number;
  /** The chance that a tree flooded to shallow water stays standing, from 0 to 1. */
  standingTrees: number;
  /** The share of the standing trees that are dead, from 0 to 1. */
  deadTrees: number;
  /** The tile of the trees that flood. */
  treeTile: TileValue;
  /** The tile of deep water. */
  deepTile: TileValue;
  /** The tile of shallow water. */
  shallowTile: TileValue;
  /** The tile of reeds. */
  reedTile: TileValue;
  /** The tile of mud. */
  mudTile: TileValue;
  /** The tile of a dead tree. */
  deadTreeTile: TileValue;
}
