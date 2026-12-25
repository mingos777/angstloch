import type { Area } from '../core/area';
import type { Point } from '../core/point';

/** The area without the lines along its sides where no tile is open, such as those of a wall. Its sizes are 0 when none is open at all. */
export function trimArea(area: Area, isOpen: (tile: Point) => boolean): Area {
  let [left, top] = [area.x, area.y];
  let [right, bottom] = [area.x + area.width, area.y + area.height];
  const isShut = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y < y1; ++y) {
      for (let x = x0; x < x1; ++x) {
        if (isOpen({ x, y })) {
          return false;
        }
      }
    }
    return true;
  };
  while (top < bottom && isShut(left, top, right, top + 1)) {
    ++top;
  }
  while (top < bottom && isShut(left, bottom - 1, right, bottom)) {
    --bottom;
  }
  while (left < right && isShut(left, top, left + 1, bottom)) {
    ++left;
  }
  while (left < right && isShut(right - 1, top, right, bottom)) {
    --right;
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}
