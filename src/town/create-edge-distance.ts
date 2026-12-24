import type { Area } from '../core/area';

/**
 * How far each tile of an area lies from the edge of the map it is in, in
 * the coordinates of the area: 0 on the outermost row or column of the map,
 * negative outside the map.
 */
export function createEdgeDistance(
  box: Area,
  mapWidth: number,
  mapHeight: number,
): (x: number, y: number) => number {
  return (x, y) => {
    const mx = x + box.x;
    const my = y + box.y;
    return Math.min(mx, my, mapWidth - 1 - mx, mapHeight - 1 - my);
  };
}
