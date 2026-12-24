import type { Grid } from '../core/grid';
import type { Tile } from '../core/tile';
import type { Plot } from './plot';

/**
 * The map while a pipeline builds it. Steps change `grid` and `prunable` in
 * place; whatever else they report is merged in by the pipeline as extras.
 */
export interface MapState {
  /** The tiles. */
  grid: Grid;
  /** The tile the map started as. A tile that still holds it is untouched ground. It may be a tile of the game's own, although the type says `Tile`. */
  base: Tile;
  /**
   * One byte per tile, row by row like the grid: 1 where the tile is ground
   * cover that a later step may remove (a tree), 0 elsewhere. A step that
   * stamps a tile clears its byte, see `stampTile`.
   */
  prunable: Uint8Array;
  /**
   * One byte per tile, row by row, holding a `Reserve` value: `None` where a
   * step may build, `Solid` where none may dig through (a room, a template) and
   * `Openable` where a step may also open an exit. Unlike `prunable`,
   * `stampTile` leaves it alone, see `reserveTile` and `openReserved`.
   */
  reserved: Uint8Array;
  /**
   * The plots of ground that steps have marked for later steps to fill, absent
   * until one has. A step that marks some returns the list with its own
   * appended, like any extra; one that builds in some claims them in place, by
   * a new list (see `placeAreas`).
   */
  plots?: Plot[];
}
