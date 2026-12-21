import { pickRandom } from '../core/pick-random';
import type { Random } from '../core/random';
import { randomInt } from '../core/random-int';
import type { Range } from '../core/range';
import { poolDisc } from './pool-disc';

/**
 * Picks where the pools of `floodBanks` go: `count` pools, each of a radius
 * from `size`, whose every tile lies on a tile that `fits` marks, and which
 * keep a tile (8-way) from the pools picked before. A pool with no room is
 * left out, so fewer may come back. Draws the count, then the radius and the
 * middle of each pool in turn (the middle only when there is room).
 */
export function findPoolSites(
  fits: Uint8Array,
  width: number,
  height: number,
  count: Range,
  size: Range,
  random: Random,
): { x: number; y: number; radius: number }[] {
  const taken = new Uint8Array(width * height);
  const sites: { x: number; y: number; radius: number }[] = [];
  const wanted = randomInt(random, count.min, count.max);
  for (let pool = 0; pool < wanted; ++pool) {
    const radius = randomInt(random, size.min, size.max);
    const disc = poolDisc(radius);
    const room: number[] = [];
    for (let at = 0; at < fits.length; ++at) {
      const x = at % width;
      const y = Math.floor(at / width);
      const free = disc.every(({ dx, dy }) => {
        const tx = x + dx;
        const ty = y + dy;
        const there = ty * width + tx;
        return (
          tx >= 0 &&
          ty >= 0 &&
          tx < width &&
          ty < height &&
          fits[there] === 1 &&
          taken[there] !== 1
        );
      });
      if (free) {
        room.push(at);
      }
    }
    if (room.length === 0) {
      continue;
    }
    const middle = pickRandom(random, room);
    const x = middle % width;
    const y = Math.floor(middle / width);
    sites.push({ x, y, radius });
    // the pool and a tile round it, so that the next keeps apart
    for (const { dx, dy } of disc) {
      for (let ny = -1; ny <= 1; ++ny) {
        for (let nx = -1; nx <= 1; ++nx) {
          const tx = x + dx + nx;
          const ty = y + dy + ny;
          if (tx >= 0 && ty >= 0 && tx < width && ty < height) {
            taken[ty * width + tx] = 1;
          }
        }
      }
    }
  }
  return sites;
}
