/**
 * The offsets of the tiles of a pool of `floodBanks` from its middle, with
 * their distance from it: every tile within half a tile less than the radius.
 */
export function poolDisc(
  radius: number,
): { dx: number; dy: number; d: number }[] {
  const tiles: { dx: number; dy: number; d: number }[] = [];
  const reach = Math.ceil(radius);
  for (let dy = -reach; dy <= reach; ++dy) {
    for (let dx = -reach; dx <= reach; ++dx) {
      const d = Math.hypot(dx, dy);
      if (d <= radius - 0.5) {
        tiles.push({ dx, dy, d });
      }
    }
  }
  return tiles;
}
