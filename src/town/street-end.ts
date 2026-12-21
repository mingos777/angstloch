import type { Point } from '../core/point';
import type { TownSide } from '../rooms/town-side';

/**
 * Where a street runs off an open side of its area: the edge of the map, when
 * the area is the whole map. `x` and `y` are its first tile on that edge, the
 * leftmost or the topmost, and the street covers `width` tiles along the edge
 * from there.
 */
export interface StreetEnd extends Point {
  /** The side of the area it runs off. */
  side: TownSide;
  /** Its width in tiles, along the edge. */
  width: number;
}
