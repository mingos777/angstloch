import type { Point } from '../core/point';

/** Whether the last of the points of a stream lies in the sea, a byte per tile, 1 for the sea. Of the branches only the distributaries of a delta end there. */
export function runsIntoSea(
  points: readonly Point[],
  mapWidth: number,
  sea?: Uint8Array,
): boolean {
  const end = points.at(-1);
  return end !== undefined && sea?.[end.y * mapWidth + end.x] === 1;
}
