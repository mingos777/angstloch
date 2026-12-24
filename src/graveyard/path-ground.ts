/** The ground round the paths of a map, one entry per tile, row by row. */
export interface PathGround {
  /** How far a tile is from the nearest path, counting a diagonal step as 1: 0 on a path, and -1 for a tile that no walk reaches. */
  distance: Int32Array;
  /** Which side of which path a tile belongs to, a number from 0 to `sides - 1`; -1 on a path and where no walk reaches. */
  side: Int32Array;
  /** How far along its side a tile lies, in tiles beside the path, so that tiles straight behind each other share a number; -1 where `side` is. */
  along: Int32Array;
  /** How many sides there are. */
  sides: number;
}
