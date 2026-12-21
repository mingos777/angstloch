import type { Tile } from './tile';

/**
 * A tile a step may be given: one of the `Tile` values, or a value of the
 * game's own, a whole number from 0 to 255. Angstloch keeps 0 to 127 for
 * `Tile` and never uses 128 to 255, so a game's own tiles go there. A step
 * treats a tile it does not know as plain ground. Tiles that are reported back,
 * such as `Grid#get`, are typed `Tile` all the same, and may hold such a value
 * when it was given.
 */
export type TileValue = Tile | (number & {});
