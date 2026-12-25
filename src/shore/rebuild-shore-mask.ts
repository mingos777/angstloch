import { rebuildSea } from './rebuild-sea';
import type { Shore } from './shore';

/** Works out the sea and the sand of a shore from the `shore` extra, for steps that keep off both. Returns a byte per tile, row by row, 1 for either. */
export function rebuildShoreMask(
  shore: Shore,
  mapWidth: number,
  mapHeight: number,
): Uint8Array {
  const mask = rebuildSea(shore, mapWidth, mapHeight);
  for (const { x, y } of shore.sand) {
    mask[y * mapWidth + x] = 1;
  }
  return mask;
}
