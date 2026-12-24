/** The four steps along edges, then the four across corners. */
const RING = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
] as const;

/**
 * Puts the tiles of a winding line in order, from one end to the other, by
 * steps along edges where it can and across corners where it cannot. A line in
 * several pieces, or one that forks, comes back as several.
 */
export function walkTiles(tiles: readonly number[], width: number): number[][] {
  const left = new Set(tiles);
  const besides = (at: number) => {
    const x = at % width;
    return RING.filter(([dx]) => x + dx >= 0 && x + dx < width)
      .map(([dx, dy]) => at + dy * width + dx)
      .filter((next) => left.has(next));
  };
  const ends = tiles.filter((at) => besides(at).length <= 1);
  const lines: number[][] = [];
  for (const start of [...ends, ...tiles]) {
    if (!left.has(start)) {
      continue;
    }
    const line: number[] = [];
    let at: number | undefined = start;
    while (at !== undefined) {
      line.push(at);
      left.delete(at);
      at = besides(at)[0];
    }
    lines.push(line);
  }
  return lines;
}
