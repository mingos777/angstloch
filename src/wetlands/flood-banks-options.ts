import type { DistanceMetric } from '../core/distance-metric';
import type { Range } from '../core/range';
import type { TileValue } from '../core/tile-value';
import type { NoiseFunction } from '../noise/noise-function';
import type { BankPools } from './bank-pools';

export interface FloodBanksOptions {
  /** How many tiles from the water of the streams the floodplain reaches, a range of whole numbers of at least 1. The reach drifts between its two ends over the map with a slow noise of its own, so that the floodplain is wider in some places than in others. Tributaries take the same range. No mud lies beyond the reach. Defaults to `{ min: 4, max: 10 }`. */
  reach?: Range;
  /** Size in tiles of a feature of the noise that drifts the reach between its two ends, along both axes. Larger values make the width of the mud change more slowly along a stream. Defaults to 50. */
  reachScale?: number;
  /** How the distance from the water is measured: `'chebyshev'` counts a diagonal step as one tile, `'manhattan'` counts only orthogonal steps, and `'euclidean'` measures the straight line between tile centers. Defaults to `'euclidean'`. */
  distance?: DistanceMetric;
  /** How much the wetness follows the noise rather than the distance from the water, from 0 to 1. At 0 the mud runs along the stream as a clean strip; higher values make its edge ragged, with tongues of mud and islands of dry ground, and at 1 the mud is noise cut off at the reach. Defaults to 0.5. */
  roughness?: number;
  /** Size in tiles of a feature of the wetness noise along the x axis, before rotation. Defaults to 12. */
  scaleX?: number;
  /** Size in tiles of a feature of the wetness noise along the y axis, before rotation. Defaults to 12. */
  scaleY?: number;
  /** Clockwise rotation of the wetness noise in degrees. Defaults to 0. */
  rotation?: number;
  /** Number of layers of the built-in noise, each finer than the one before. Defaults to 3. */
  octaves?: number;
  /** How much each layer of the built-in noise counts against the one before it, from 0 to 1. Defaults to 0.5. */
  persistence?: number;
  /** How much finer each layer of the built-in noise is than the one before it. Defaults to 2. */
  lacunarity?: number;
  /** Noise to use instead of the built-in simplex noise: a function of positions in noise units that returns a number from -1 to 1, the lower the wetter. The scales and the rotation apply to it, but `octaves`, `persistence` and `lacunarity` do not. */
  noise?: NoiseFunction;
  /** The wetness, from -1 to 1, below which a tile within the reach is mud. At a `roughness` of 0 the mud ends where the slope reaches it: at about two thirds of the reach with the default. Defaults to 0.35. */
  mudLevel?: number;
  /** The tile of mud. Defaults to `Tile.Mud`. */
  mudTile?: TileValue;
  /** Pools of standing water in the mud, apart from the streams: never on a tile beside a stream's water, wholly inside the mud, and a tile apart from each other. Each has a deep core, shallow water with reeds on its fringe, and trees left standing in it. Defaults to no pools (a `count` of `{ min: 0, max: 0 }`); a field left out keeps its default. */
  pools?: BankPools;
}
