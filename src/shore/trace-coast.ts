import type { Point } from '../core/point';

/**
 * Follows the line between sea and land from border to border, with the sea on
 * the left, and lists the tiles of the sea along it, each next to the one
 * before it, edge to edge. `sea` has a byte per tile, 1 for the sea, and both
 * the sea and the land must be one piece, as `planSea` leaves them, so that
 * there is a single line between them. Empty when there is no sea or no land.
 */
export function traceCoast(
  sea: Uint8Array,
  mapWidth: number,
  mapHeight: number,
): Point[] {
  const isLand = (x: number, y: number) =>
    x >= 0 &&
    y >= 0 &&
    x < mapWidth &&
    y < mapHeight &&
    sea[y * mapWidth + x] === 0;
  // the corners of the tiles, numbered row by row
  const corner = (x: number, y: number) => y * (mapWidth + 1) + x;
  // every edge between sea and land, by the corner it starts at
  const edges = new Map<number, { tile: Point; end: number }>();
  const ends = new Set<number>();
  for (let y = 0; y < mapHeight; ++y) {
    for (let x = 0; x < mapWidth; ++x) {
      if (sea[y * mapWidth + x] !== 1) {
        continue;
      }
      const [topLeft, topRight, bottomLeft, bottomRight] = [
        corner(x, y),
        corner(x + 1, y),
        corner(x, y + 1),
        corner(x + 1, y + 1),
      ];
      for (const [land, start, end] of [
        [isLand(x - 1, y), topLeft, bottomLeft],
        [isLand(x, y + 1), bottomLeft, bottomRight],
        [isLand(x + 1, y), bottomRight, topRight],
        [isLand(x, y - 1), topRight, topLeft],
      ] as const) {
        if (land) {
          edges.set(start, { tile: { x, y }, end });
          ends.add(end);
        }
      }
    }
  }

  const coast: Point[] = [];
  const first = [...edges.keys()].find((start) => !ends.has(start));
  let edge = first === undefined ? undefined : edges.get(first);
  while (edge) {
    const { tile, end } = edge;
    const last = coast.at(-1);
    if (last && last.x !== tile.x && last.y !== tile.y) {
      // round a corner of the land, through the tile of the sea off it
      const between = { x: last.x, y: tile.y };
      coast.push(
        isLand(between.x, between.y) ? { x: tile.x, y: last.y } : between,
      );
    }
    if (last?.x !== tile.x || last.y !== tile.y) {
      coast.push(tile);
    }
    edge = edges.get(end);
  }
  return coast;
}
