import type { Point } from '../core/point';
import type { BuildingSide } from '../rooms/building-side';
import type { LaidBuilding } from '../town/lay-buildings';

/**
 * The spots for graves inside a tomb: along its inner walls, from the back
 * corners on, every other tile, so that no two touch and each can be walked
 * to from the door. The tile inside the door stays clear, unless it is the
 * only one.
 */
export function findBurialSpots({
  footprint,
  doors,
  front,
}: Pick<LaidBuilding, 'footprint' | 'doors' | 'front'>): Point[] {
  const [left, top] = [footprint.x + 1, footprint.y + 1];
  const [across, down] = [footprint.width - 2, footprint.height - 2];
  const sideways = front === 'left' || front === 'right';
  const [wide, deep] = sideways ? [down, across] : [across, down];
  /** The tile `a` along the back wall and `b` out from it. */
  const tileAt = (a: number, b: number): Point => {
    const spots: Record<BuildingSide, Point> = {
      top: { x: left + a, y: top + down - 1 - b },
      bottom: { x: left + a, y: top + b },
      left: { x: left + across - 1 - b, y: top + a },
      right: { x: left + b, y: top + a },
    };
    return spots[front];
  };
  const [door] = doors;
  const isInsideDoor = ({ x, y }: Point) =>
    door !== undefined && Math.abs(x - door.x) + Math.abs(y - door.y) === 1;

  const spots: Point[] = [];
  for (let b = 0; b < deep; ++b) {
    for (let a = 0; a < wide; ++a) {
      const spot = tileAt(a, b);
      const fromSide = Math.min(a, wide - 1 - a);
      const isBySide = fromSide === 0;
      const isAtBack = b === 0;
      if (
        // in a room one tile across or deep, a grave between its ends would cut it
        (wide === 1 ? isAtBack : isBySide || (isAtBack && deep > 1)) &&
        b % 2 === 0 &&
        fromSide % 2 === 0 &&
        (!isInsideDoor(spot) || wide * deep === 1) &&
        !spots.some(
          ({ x, y }) => Math.abs(x - spot.x) + Math.abs(y - spot.y) === 1,
        )
      ) {
        spots.push(spot);
      }
    }
  }
  return spots;
}
