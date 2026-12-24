import type { Grid } from '../core/grid';
import { Tile } from '../core/tile';

/** How far every tile is from the nearest `Road`, counted along edges and over anything, up to `limit`, which must be 254 at most: tiles further off, or on a map with no road, hold `limit + 1`. */
export function measureRoadDistance(grid: Grid, limit: number): Uint8Array {
  const { width, height } = grid;
  const distance = new Uint8Array(width * height).fill(limit + 1);
  let edge: number[] = [];
  for (let at = 0; at < distance.length; ++at) {
    if (grid.get(at % width, Math.floor(at / width)) === Tile.Road) {
      distance[at] = 0;
      edge.push(at);
    }
  }
  for (let far = 1; far <= limit && edge.length > 0; ++far) {
    const next: number[] = [];
    for (const at of edge) {
      const x = at % width;
      for (const [beside, inside] of [
        [at - 1, x > 0],
        [at + 1, x < width - 1],
        [at - width, at >= width],
        [at + width, at < width * (height - 1)],
      ] as const) {
        if (inside && (distance[beside] ?? 0) > far) {
          distance[beside] = far;
          next.push(beside);
        }
      }
    }
    edge = next;
  }
  return distance;
}
