import type { Range } from '../core/range';
import type { TileValue } from '../core/tile-value';

/** Options of `layHedges`. */
export interface LayHedgesOptions {
  /** The chance, from 0 to 1, that a block gets a hedge round it. Defaults to 0.5. */
  around?: number;
  /** How many openings a hedge round a block has, each onto a street, a `Range` of whole numbers of at least 1. One is picked for each block, and those that find no room are left out, but a block with no room for any gets no hedge round it. Defaults to `{ min: 1, max: 2 }`. */
  openings?: Range;
  /** How wide an opening is, in whole tiles of at least 1, drawn for each, and narrower, down to `min`, where there is no room. Defaults to `{ min: 1, max: 2 }`. */
  openingWidth?: Range;
  /** The chance, from 0 to 1, that a hedge runs across a block, with an opening in it, and cuts it into two sections, whether or not there is one round it. Defaults to 0.25. */
  split?: number;
  /** What a hedge does on a side of a block where trees of `layAvenues` stand on the verge: `'behind'` lays it a tile behind them, `'join'` on their line, so that they become part of it. Run `layAvenues` first. A side with no such trees keeps its hedge on the outermost tiles. Defaults to `'behind'`. */
  avenues?: 'behind' | 'join';
  /** The tile of the hedges: any `Tile` value, or a tile of the game's own (a `TileValue`), such as a hedge or a railing. Defaults to `Tile.Tree`. */
  tile?: TileValue;
}
