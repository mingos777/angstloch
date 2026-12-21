import type { TileValue } from '../core/tile-value';
import type { NoiseFunction } from '../noise/noise-function';

/** Options of `layRidges`. */
export interface LayRidgesOptions {
  /** Size in tiles of a feature of the ridge noise along the x axis, before rotation. Larger values make longer, straighter ridges further apart. Defaults to 30. */
  scaleX?: number;
  /** Size in tiles of a feature of the ridge noise along the y axis, before rotation. Defaults to 30. */
  scaleY?: number;
  /** Clockwise rotation of the ridge noise in degrees, which makes stretched ridges run diagonally. Defaults to 0. */
  rotation?: number;
  /** Number of layers of the built-in ridge noise, each finer than the one before. With the default of 1 there is a single layer, and `persistence` and `lacunarity` have no effect. More layers make more crooked ridges. Defaults to 1. */
  octaves?: number;
  /** How much each layer of the built-in ridge noise counts against the one before it, from 0 to 1. Only matters with more than one octave. Defaults to 0.5. */
  persistence?: number;
  /** How much finer each layer of the built-in ridge noise is than the one before it. Only matters with more than one octave. Defaults to 2. */
  lacunarity?: number;
  /** Noise to use instead of the built-in simplex noise for the ridges: a function of positions in noise units that returns a number from -1 to 1. Ridges run where it crosses 0. The scales and the rotation apply to it, but `octaves`, `persistence` and `lacunarity` do not. */
  noise?: NoiseFunction;
  /** How thick the ridges are: a tile is rock where the ridge noise lies within this distance of 0, from 0 to 1. Defaults to 0.12. */
  thickness?: number;
  /** The share of the ridges that is broken away into gaps, from 0 to 1. A second noise picks where, so the gaps come in stretches and the ridges in pieces. Defaults to 0.4. */
  gaps?: number;
  /** Size in tiles of a feature of the noise that breaks the gaps, along both axes. Smaller values make shorter pieces and more gaps. Defaults to 10. */
  gapScale?: number;
  /** Pieces of rock of fewer tiles than this are dropped, so that no specks are left, and holes of ground of fewer tiles that the rock closes in are filled, a whole number of at least 1. Defaults to 4. */
  minLength?: number;
  /** How many tiles are kept between the rock and any tile that is not free (roads, water, bridges, templates, reserved tiles), a whole number of at least 0. Defaults to 1. */
  clearance?: number;
  /** The tile of the rock. Defaults to `Tile.Stone`. It must differ from the base tile of the map. */
  tile?: TileValue;
}
