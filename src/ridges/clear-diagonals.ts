import { findCornerContact } from './find-corner-contact';

/**
 * Clears rock until it touches no rock, nor a fixed solid tile, only at a
 * corner: of each such pair, the rock tile farther from the crest (the higher
 * `level`) goes. It only ever clears, so it joins and never cuts. Changes
 * `rock` in place.
 */
export function clearDiagonals(
  rock: Uint8Array,
  fixed: Uint8Array,
  level: Float32Array,
  width: number,
  height: number,
): void {
  const solid = (at: number) => rock[at] === 1 || fixed[at] === 1;
  for (let changed = true; changed;) {
    changed = false;
    for (let y = 0; y < height - 1; ++y) {
      for (let x = 0; x < width - 1; ++x) {
        const contact = findCornerContact(solid, y * width + x, width);
        if (!contact) {
          continue;
        }
        const [first, second] = contact.pair.filter((at) => rock[at] === 1);
        if (first === undefined) {
          continue;
        }
        rock[
          second === undefined || (level[first] ?? 0) > (level[second] ?? 0)
            ? first
            : second
        ] = 0;
        changed = true;
      }
    }
  }
}
