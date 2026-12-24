import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import type { MapState } from '../pipeline/map-state';
import { findRoadAvenue } from '../planting/find-road-avenue';
import { findStreetAvenue } from '../planting/find-street-avenue';
import { measureRoadDistance } from '../planting/measure-road-distance';
import type { Road } from '../roads/road';
import type { Street } from '../rooms/street';
import { isObstacle } from './is-obstacle';
import type { PathGround } from './path-ground';
import { walkTiles } from './walk-tiles';

/** The eight tiles round a tile, those along its edges first. */
const RING = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
] as const;

/**
 * Measures how far every tile is from the nearest path, by a walk from every
 * `Road` tile, diagonal steps included, over everything but obstacles (see
 * `isObstacle`), and which side of which path it belongs to.
 *
 * The sides are those of the `streets` and `roads` extras. Ground beside a path
 * they do not tell about, such as the end of a road, joins the side it touches,
 * and any stretch that touches none is a side of its own. The ground further
 * off belongs to the side it was reached from, as far along it as the tile it
 * was reached from.
 */
export function measurePathGround(
  state: MapState & Partial<{ streets: Street[]; roads: Road[] }>,
): PathGround {
  const { grid } = state;
  const { width, height } = grid;
  const distance = new Int32Array(width * height).fill(-1);
  const side = new Int32Array(width * height).fill(-1);
  const along = new Int32Array(width * height).fill(-1);

  /** The tiles round a tile that lie on the map. */
  const around = (at: number): number[] => {
    const [x, y] = [at % width, Math.floor(at / width)];
    return RING.filter(([dx, dy]) => grid.inBounds(x + dx, y + dy)).map(
      ([dx, dy]) => at + dy * width + dx,
    );
  };
  /** The tiles one step further than `edge`. */
  const spread = (edge: readonly number[], far: number): number[] => {
    const next: number[] = [];
    for (const at of edge) {
      for (const beside of around(at)) {
        if (
          distance[beside] === -1 &&
          !isObstacle(state, beside % width, Math.floor(beside / width))
        ) {
          distance[beside] = far;
          next.push(beside);
        }
      }
    }
    return next;
  };

  const paths: number[] = [];
  for (let at = 0; at < distance.length; ++at) {
    if (grid.get(at % width, Math.floor(at / width)) === Tile.Road) {
      distance[at] = 0;
      paths.push(at);
    }
  }
  const beside = spread(paths, 1);

  let sides = 0;
  const claim = (spots: readonly Point[]) => {
    const own = spots
      .filter(({ x, y }) => grid.inBounds(x, y))
      .map(({ x, y }) => y * width + x)
      .filter((at) => distance[at] === 1 && side[at] === -1);
    for (const at of own) {
      side[at] = sides;
    }
    sides += own.length > 0 ? 1 : 0;
  };
  for (const street of state.streets ?? []) {
    findStreetAvenue(street, 1).sides.forEach(claim);
  }
  const roads = state.roads ?? [];
  if (roads.length > 0) {
    const near = measureRoadDistance(grid, 2);
    for (const road of roads) {
      findRoadAvenue(road, 1, near, grid).sides.forEach(claim);
    }
  }

  /** Hands the side of the tiles of `queue` on to those beside a path that they touch. */
  const handOn = (queue: number[]) => {
    for (const at of queue) {
      for (const next of around(at)) {
        if (distance[next] === 1 && side[next] === -1) {
          side[next] = side[at] ?? -1;
          queue.push(next);
        }
      }
    }
  };
  handOn(beside.filter((at) => side[at] !== -1));
  for (const at of beside) {
    if (side[at] === -1) {
      side[at] = sides++;
      handOn([at]);
    }
  }

  // number the tiles beside each side of a path from one end to the other
  const bySide = Array.from({ length: sides }, (): number[] => []);
  for (const at of [...beside].sort((a, b) => a - b)) {
    bySide[side[at] ?? -1]?.push(at);
  }
  for (const line of bySide.flatMap((tiles) => walkTiles(tiles, width))) {
    line.forEach((at, index) => {
      along[at] = index;
    });
  }

  let edge = beside;
  for (let far = 2; edge.length > 0; ++far) {
    edge = spread(edge, far);
    for (const at of edge) {
      // the first tile a step nearer, along an edge if there is one
      const from = around(at).find((near) => distance[near] === far - 1);
      side[at] = from === undefined ? -1 : (side[from] ?? -1);
      along[at] = from === undefined ? -1 : (along[from] ?? -1);
    }
  }
  return { distance, side, along, sides };
}
