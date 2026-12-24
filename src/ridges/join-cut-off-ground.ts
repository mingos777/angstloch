import { findGroundPockets } from './find-ground-pockets';
import { labelGround } from './label-ground';

/**
 * Clears rock until it splits no piece of the ground that was whole before
 * it: every pocket of a split piece but the largest, smallest first, is
 * joined to open ground outside it in its piece through the fewest rock
 * tiles, walking along edges, and the pockets are found again until none is
 * cut off.
 * `ground` is 1 where a tile could be walked before the rock. Changes `rock`
 * in place.
 */
export function joinCutOffGround(
  ground: Uint8Array,
  rock: Uint8Array,
  width: number,
  height: number,
): void {
  const before = labelGround(ground, width, height);
  for (;;) {
    const cutOff = findGroundPockets(before, ground, rock, width, height)
      .filter(({ largest }) => !largest)
      .sort((a, b) => a.tiles.length - b.tiles.length);
    if (cutOff.length === 0) {
      return;
    }
    for (const pocket of cutOff) {
      clearPath(pocket.tiles, before, rock, width, height);
    }
  }
}

/**
 * Clears the rock on the cheapest walk, along edges and within the same piece
 * of `before`, from the tiles of a pocket to open ground outside it, where a
 * rock tile costs 1 and an open one 0.
 */
function clearPath(
  tiles: readonly number[],
  before: Int32Array,
  rock: Uint8Array,
  width: number,
  height: number,
): void {
  const size = width * height;
  const piece = before[tiles[0] ?? 0] ?? 0;
  const inPocket = new Uint8Array(size);
  const cost = new Int32Array(size).fill(-1);
  const from = new Int32Array(size).fill(-1);
  // the tiles to go on from: those a free step reached come first, the last
  // of them on top, then the others in the order they were reached
  const free: number[] = [];
  const queue: number[] = [];
  let head = 0;
  for (const at of tiles) {
    inPocket[at] = 1;
    cost[at] = 0;
    queue.push(at);
  }
  while (free.length > 0 || head < queue.length) {
    const at = free.pop() ?? queue[head++] ?? 0;
    if (!rock[at] && !inPocket[at]) {
      // open ground of the same piece outside the pocket: clear the way here
      for (let back = at; back !== -1; back = from[back] ?? -1) {
        rock[back] = 0;
      }
      return;
    }
    const x = at % width;
    const neighbors = [
      at - width,
      at + width,
      x > 0 ? at - 1 : -1,
      x < width - 1 ? at + 1 : -1,
    ];
    for (const next of neighbors) {
      if (next < 0 || next >= size || before[next] !== piece) {
        continue;
      }
      const step = rock[next] ? 1 : 0;
      const total = (cost[at] ?? 0) + step;
      const known = cost[next] ?? -1;
      if (known !== -1 && known <= total) {
        continue;
      }
      cost[next] = total;
      from[next] = at;
      if (step === 0) {
        free.push(next);
      } else {
        queue.push(next);
      }
    }
  }
}
