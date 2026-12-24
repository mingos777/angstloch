import type { AvenueSpot } from './avenue-rows';

/**
 * The spots of one side of a road where its trees go: one every `spacing + 1`
 * tiles of its length, with what is left over shared between its two ends, so
 * that the trees of both sides stand in pairs. On a bend, where no spot lies
 * beside the very tile, the one beside the tile next to it is taken. With a
 * `spacing` of 0 it is every spot.
 */
export function pickAvenueSpots(
  spots: readonly AvenueSpot[],
  length: number,
  spacing: number,
): AvenueSpot[] {
  if (spacing === 0) {
    return [...spots];
  }
  const step = spacing + 1;
  const byAlong = new Map<number, AvenueSpot>();
  for (const spot of spots) {
    if (!byAlong.has(spot.along)) {
      byAlong.set(spot.along, spot);
    }
  }
  const picked: AvenueSpot[] = [];
  for (
    let along = Math.floor(((length - 1) % step) / 2);
    along < length;
    along += step
  ) {
    const spot =
      byAlong.get(along) ?? byAlong.get(along + 1) ?? byAlong.get(along - 1);
    if (spot) {
      picked.push(spot);
    }
  }
  return picked;
}
