import type { GroundPocket } from './ground-pocket';

/**
 * Fills with rock the small holes the rock cuts out of the ground: every
 * pocket but the largest of its piece with fewer than `minLength` tiles, all
 * of which may hold rock (`eligible`). Changes `rock` in place.
 */
export function fillGroundHoles(
  pockets: readonly GroundPocket[],
  rock: Uint8Array,
  eligible: Uint8Array,
  minLength: number,
): void {
  for (const { tiles, largest } of pockets) {
    if (
      !largest &&
      tiles.length < minLength &&
      tiles.every((at) => eligible[at] === 1)
    ) {
      for (const at of tiles) {
        rock[at] = 1;
      }
    }
  }
}
