/** The least tiles of land between the sea and a stream that has not run into it. */
const LAND_GAP = 2;

/** How near the sea, in tiles from its centerline, corners included, a stream of the given width counts as having met it: its water would touch the sea or leave a mere strip of land. */
export function seaReach(width: number): number {
  return Math.floor(width / 2) + LAND_GAP;
}
