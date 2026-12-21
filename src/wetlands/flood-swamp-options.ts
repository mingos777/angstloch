import type { TileValue } from '../core/tile-value';
import type { NoiseFunction } from '../noise/noise-function';

/** Patches of mud on the dry ground, from a noise of their own. */
export interface MudPatches {
  /** The level of the patch noise, from -1 to 1, below which dry ground is mud. -1 turns the patches off. Defaults to -0.35. */
  level?: number;
  /** Size in tiles of a feature of the patch noise along the x axis. Defaults to 25. */
  scaleX?: number;
  /** Size in tiles of a feature of the patch noise along the y axis. Defaults to 25. */
  scaleY?: number;
}

export interface FloodSwampOptions {
  /** Size in tiles of a feature of the wetness noise along the x axis, before rotation. Larger values make broader pools and stretches of dry ground. Defaults to 40. */
  scaleX?: number;
  /** Size in tiles of a feature of the wetness noise along the y axis, before rotation. Defaults to 40. */
  scaleY?: number;
  /** Clockwise rotation of the wetness noise in degrees. Defaults to 0. */
  rotation?: number;
  /** Number of layers of the built-in noise, each finer than the one before. More layers break the water into more hummocks and pools, and narrow the spread of the noise toward 0, so the levels flood less. Defaults to 3. */
  octaves?: number;
  /** How much each layer of the built-in noise counts against the one before it, from 0 to 1. Defaults to 0.5. */
  persistence?: number;
  /** How much finer each layer of the built-in noise is than the one before it. Defaults to 2. */
  lacunarity?: number;
  /** Noise to use instead of the built-in simplex noise: a function of positions in noise units that returns a number from -1 to 1, the lower the wetter. The scales and the rotation apply to it, but `octaves`, `persistence` and `lacunarity` do not. */
  noise?: NoiseFunction;
  /** The noise level, from -1 to 1, below which the water is deep. Defaults to -0.55. */
  deepLevel?: number;
  /** The noise level from which reeds may grow: the shallow water from here up to `waterLevel` is the fringe of the reeds. From `deepLevel` to `waterLevel`. Defaults to -0.35. */
  reedLevel?: number;
  /** The waterline: the noise level below which the ground is under water, shallow from `deepLevel` up. Defaults to -0.15. */
  waterLevel?: number;
  /** The noise level below which the ground above the waterline is mud. Equal to `waterLevel` for no mud. Defaults to 0.15. */
  mudLevel?: number;
  /** Patches of mud on the dry ground above `mudLevel`, away from the water, from a second noise with the same octaves, persistence and lacunarity as the first, and the same rotation. Like the mud band, they cover only the base tile. Defaults to `{ level: -0.35, scaleX: 25, scaleY: 25 }`; a field left out keeps its default. */
  mudPatches?: MudPatches;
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
  /** The tile of mud. Defaults to `Tile.Mud`. */
  mudTile?: TileValue;
  /** The tile of a dead tree. Defaults to `Tile.DeadTree`. */
  deadTreeTile?: TileValue;
}
