/** One row of a graveyard: its tiles in order, and where on it graves have their places. */
export interface GraveRow {
  /** The tiles of the row, from one end to the other. */
  tiles: number[];
  /** Whether each tile is the place of a grave, and not a gap. */
  places: boolean[];
  /** The first tile, as an index into `tiles`, of the stretch that takes graves. */
  from: number;
  /** The tile after the last one of that stretch. The places outside it stay empty. */
  to: number;
}
