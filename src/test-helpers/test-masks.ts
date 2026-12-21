/** The masks of a map drawn as rows of text: `.` open ground, `#` rock laid on ground, `~` no ground (deep water or wall), `x` ground that may hold no rock. For the tests of `src/ridges/`. */
export function testMasks(...rows: string[]): {
  ground: Uint8Array;
  rock: Uint8Array;
  eligible: Uint8Array;
  width: number;
  height: number;
} {
  const width = rows[0]?.length ?? 0;
  const height = rows.length;
  const cells = rows.join('').split('');
  return {
    ground: Uint8Array.from(cells, (cell) => (cell === '~' ? 0 : 1)),
    rock: Uint8Array.from(cells, (cell) => (cell === '#' ? 1 : 0)),
    eligible: Uint8Array.from(cells, (cell) =>
      cell === '~' || cell === 'x' ? 0 : 1,
    ),
    width,
    height,
  };
}
