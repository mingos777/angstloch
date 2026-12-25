/**
 * Measures how many tiles every tile is from the nearest marked one, with
 * diagonal steps counting as 1. Returns a number per tile, row by row: 0 on the
 * marked tiles, and `Infinity` everywhere when there are none.
 */
export function measureTerrainDistance(
  terrain: Uint8Array,
  width: number,
  height: number,
): Float32Array {
  const distances = Float32Array.from(terrain, (mark) =>
    mark === 1 ? 0 : Infinity,
  );
  const relax = (
    x: number,
    y: number,
    neighbors: readonly (readonly [number, number])[],
  ) => {
    const at = y * width + x;
    for (const [dx, dy] of neighbors) {
      if (x + dx >= 0 && x + dx < width && y + dy >= 0 && y + dy < height) {
        const there = distances[at + dy * width + dx] ?? Infinity;
        distances[at] = Math.min(distances[at] ?? Infinity, there + 1);
      }
    }
  };
  // once down and once up, each tile from the neighbors that are settled
  const above = [
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ] as const;
  const below = above.map(([dx, dy]) => [-dx, -dy] as const);
  for (let at = 0; at < distances.length; ++at) {
    relax(at % width, Math.floor(at / width), above);
  }
  for (let at = distances.length - 1; at >= 0; --at) {
    relax(at % width, Math.floor(at / width), below);
  }
  return distances;
}
