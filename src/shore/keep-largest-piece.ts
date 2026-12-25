import { DIRECTIONS } from '../core/directions';

/**
 * Leaves only the largest piece of the tiles that hold `value` in a mask of 0
 * and 1, joined along edges: the tiles of every other piece are flipped, in
 * place. Of pieces of the same size the first one is kept.
 */
export function keepLargestPiece(
  mask: Uint8Array,
  width: number,
  height: number,
  value: 0 | 1,
): void {
  const seen = new Uint8Array(mask.length);
  let largest: number[] = [];
  for (let start = 0; start < mask.length; ++start) {
    if (seen[start] === 1 || mask[start] !== value) {
      continue;
    }
    seen[start] = 1;
    const piece = [start];
    // the list grows while it is walked
    for (const at of piece) {
      const x = at % width;
      const y = Math.floor(at / width);
      for (const { x: dx, y: dy } of DIRECTIONS) {
        const [nx, ny] = [x + dx, y + dy];
        const next = ny * width + nx;
        if (
          nx >= 0 &&
          ny >= 0 &&
          nx < width &&
          ny < height &&
          seen[next] === 0 &&
          mask[next] === value
        ) {
          seen[next] = 1;
          piece.push(next);
        }
      }
    }
    if (piece.length > largest.length) {
      largest = piece;
    }
  }
  for (let at = 0; at < mask.length; ++at) {
    if (mask[at] === value) {
      mask[at] = 1 - value;
    }
  }
  for (const at of largest) {
    mask[at] = value;
  }
}
