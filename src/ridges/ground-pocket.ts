/** A piece of the ground left open by the rock, inside a piece of the ground before it. */
export interface GroundPocket {
  /** The label of the piece of the ground before the rock that holds it. */
  piece: number;
  /** Its tiles, as indices row by row. */
  tiles: number[];
  /** Whether it is the largest pocket of its piece. */
  largest: boolean;
}
