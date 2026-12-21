import { findCornerContact } from './find-corner-contact';

/**
 * Closes every place where rock touches rock, or a fixed solid tile, only at
 * a corner: one of the two open corners that may hold rock becomes rock, the
 * one nearer the crest (the lower `level`). Where neither may, the rock tile
 * of the pair farther from the crest is cleared instead, and may hold no rock
 * again. Repeats until no such place is left. Changes `rock` in place.
 */
export function closeDiagonals(
  rock: Uint8Array,
  fixed: Uint8Array,
  eligible: Uint8Array,
  level: Float32Array,
  width: number,
  height: number,
): void {
  const canHold = eligible.slice();
  const solid = (at: number) => rock[at] === 1 || fixed[at] === 1;
  const lower = (a: number, b: number) =>
    (level[a] ?? 0) <= (level[b] ?? 0) ? a : b;
  for (let changed = true; changed;) {
    changed = false;
    for (let y = 0; y < height - 1; ++y) {
      for (let x = 0; x < width - 1; ++x) {
        const contact = findCornerContact(solid, y * width + x, width);
        if (!contact) {
          continue;
        }
        const own = contact.pair.filter((at) => rock[at] === 1);
        const [first, second] = own;
        if (first === undefined) {
          continue;
        }
        const corners = contact.corners.filter((at) => canHold[at] === 1);
        const [one, other] = corners;
        if (one !== undefined) {
          rock[other === undefined ? one : lower(one, other)] = 1;
        } else {
          const cleared =
            second === undefined
              ? first
              : lower(first, second) === first
                ? second
                : first;
          rock[cleared] = 0;
          canHold[cleared] = 0;
        }
        changed = true;
      }
    }
  }
}
