import type { Point } from '../core/point';

/** How many tiles back from its end tell which way a stream runs into the sea. */
const SPAN = 6;

/**
 * Lists the tiles that carry a stream on into the sea, so that the brush
 * stamped along them joins both of its banks to the sea, where the coast lies
 * aslant to it. They go on from the last tile the way the stream runs, for as
 * many tiles as the stream is wide or until they leave the sea. A stream that
 * does not end in the sea gets none.
 */
export function extendIntoSea(
  points: readonly Point[],
  width: number,
  sea: Uint8Array,
  mapWidth: number,
  mapHeight: number,
): Point[] {
  const isSea = ({ x, y }: Point) =>
    x >= 0 &&
    y >= 0 &&
    x < mapWidth &&
    y < mapHeight &&
    sea[y * mapWidth + x] === 1;
  const end = points.at(-1);
  const back = points[Math.max(0, points.length - 1 - SPAN)];
  if (!end || !back || back === end || !isSea(end)) {
    return [];
  }
  const [dx, dy] = [end.x - back.x, end.y - back.y];
  // a stream that bends back on itself has nowhere to go on to
  const length = Math.hypot(dx, dy) || Infinity;
  const tiles: Point[] = [];
  for (let step = 1; step <= width; ++step) {
    const tile = {
      x: Math.round(end.x + (dx / length) * step),
      y: Math.round(end.y + (dy / length) * step),
    };
    if (!isSea(tile)) {
      break;
    }
    tiles.push(tile);
  }
  return tiles;
}
