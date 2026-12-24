import type { Area } from './area';
import type { Point } from './point';

/** The smallest rectangle that holds the points, of which there must be at least one. */
export function boundsOf(points: Iterable<Point>): Area {
  // a loop, since a spread into Math.min overflows the stack on a big piece
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, y } of points) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}
