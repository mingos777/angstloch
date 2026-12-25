/** One row of a graveyard or an orchard: its tiles in order, and where on it graves or trees have their places. */
export interface SpotRow {
  /** The tiles of the row, from one end to the other. */
  tiles: number[];
  /** Whether each tile is the place of a grave or a tree, and not a gap. */
  places: boolean[];
  /** The first tile, as an index into `tiles`, of the stretch to fill. */
  from: number;
  /** The tile after the last one of that stretch. The places outside it stay empty. */
  to: number;
}
