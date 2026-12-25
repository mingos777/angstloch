import { DIRECTIONS } from '../core/directions';
import type { Shore } from './shore';
import { traceCoast } from './trace-coast';

/**
 * Works out the sea as `layShore` laid it from the `shore` extra that it
 * reports: every tile but the land, which is the piece of the map off the coast
 * whose own coast is the one reported. Returns a byte per tile, row by row, 1
 * for the sea, shallow or deep. A shore with no coast has no sea.
 */
export function rebuildSea(
  shore: Pick<Shore, 'angle' | 'coast'>,
  mapWidth: number,
  mapHeight: number,
): Uint8Array {
  const size = mapWidth * mapHeight;
  if (shore.coast.length === 0) {
    return new Uint8Array(size);
  }
  const seen = new Uint8Array(size);
  for (const { x, y } of shore.coast) {
    seen[y * mapWidth + x] = 1;
  }
  // the corner of the map farthest from the sea first, which is nearly always land
  const radians = (shore.angle * Math.PI) / 180;
  const inland =
    (Math.sin(radians) > 0 ? 0 : mapHeight - 1) * mapWidth +
    (Math.cos(radians) > 0 ? 0 : mapWidth - 1);
  for (let index = -1; index < size; ++index) {
    const start = index === -1 ? inland : index;
    if (seen[start] === 1) {
      continue;
    }
    seen[start] = 1;
    // everything is sea but the piece that this tile belongs to
    const sea = new Uint8Array(size).fill(1);
    for (const pending = [start]; pending.length > 0;) {
      const at = pending.pop() as number;
      sea[at] = 0;
      const x = at % mapWidth;
      const y = Math.floor(at / mapWidth);
      for (const { x: dx, y: dy } of DIRECTIONS) {
        const [nx, ny] = [x + dx, y + dy];
        const next = ny * mapWidth + nx;
        if (
          nx >= 0 &&
          ny >= 0 &&
          nx < mapWidth &&
          ny < mapHeight &&
          seen[next] === 0
        ) {
          seen[next] = 1;
          pending.push(next);
        }
      }
    }
    // the sea on the other side has the same coast the other way round
    const coast = traceCoast(sea, mapWidth, mapHeight);
    if (
      coast.length === shore.coast.length &&
      coast.every(
        ({ x, y }, i) => x === shore.coast[i]?.x && y === shore.coast[i].y,
      )
    ) {
      return sea;
    }
  }
  throw new RangeError('shore.coast is not a coast of this map');
}
