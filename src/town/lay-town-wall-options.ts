import type { Range } from '../core/range';
import type { TileValue } from '../core/tile-value';
import type { AreaSpec } from '../pipeline/area-spec';
import type { TownSide } from '../rooms/town-side';

/** Options of `layTownWall`. */
export interface LayTownWallOptions {
  /** The sides of the area that get a wall. A side without one leaves the town open there, to the edge of the area. Defaults to all four. */
  sides?: readonly TownSide[];
  /** How far the wall stands in from the edge of the area, in whole tiles of at least 0, on every walled side. Defaults to 3. */
  inset?: number;
  /** How thick the wall is, 1 or 2 tiles. Defaults to 1. */
  thickness?: number;
  /** How many gates each walled side gets, a `Range` of whole numbers of at least 0, drawn for each side, where a gate that finds no room is left out. With `totalGates`, the least and the most a side may get instead. Defaults to `{ min: 1, max: 1 }`, and with `totalGates` to no limit per side. */
  gates?: Range;
  /** How many gates the whole wall gets, a `Range` of whole numbers of at least 0, drawn once from the part of it that the sides can hold with `gates` each, and shared out among the walled sides at random, a longer side likelier. A gate that finds no room on its side goes to another side with room, and is left out only when none has. A range that no number of gates can meet with `gates` throws a `RangeError`. Defaults to none: `gates` is drawn for each side. */
  totalGates?: Range;
  /** The width of a gate along the wall, in whole tiles of at least 1, drawn for each gate. Defaults to `{ min: 3, max: 3 }`. */
  gateWidth?: Range;
  /** The tile the wall is made of, its gates included until they are opened: any `Tile` value, such as `Tile.Tree` for a hedge, or a tile of the game's own (a `TileValue`), such as a fence. Defaults to `Tile.Wall`. */
  tile?: TileValue;
  /** The size of the part of the map the town wall runs round. Defaults to the whole map. A smaller area goes on a random free spot. */
  area?: AreaSpec;
  /** How many walls to lay, each round an area of its own, a `Range` of whole numbers of at least 0. One is picked. Defaults to `{ min: 1, max: 1 }`, or to every open plot with `area.plots`. */
  count?: Range;
}
