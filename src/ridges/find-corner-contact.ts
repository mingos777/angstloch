/**
 * Where two solid tiles of the 2x2 block whose top left corner is `at` touch
 * only at a corner, both other tiles being open: the diagonal pair and the two
 * open corners, as indices row by row. `solid` is 1 for a solid tile.
 * `undefined` when they do not.
 */
export function findCornerContact(
  solid: (at: number) => boolean,
  at: number,
  width: number,
): { pair: [number, number]; corners: [number, number] } | undefined {
  const topLeft = at;
  const topRight = at + 1;
  const bottomLeft = at + width;
  const bottomRight = at + width + 1;
  const [a, b, c, d] = [topLeft, topRight, bottomLeft, bottomRight].map(solid);
  if (a && d && !b && !c) {
    return { pair: [topLeft, bottomRight], corners: [topRight, bottomLeft] };
  }
  if (b && c && !a && !d) {
    return { pair: [topRight, bottomLeft], corners: [topLeft, bottomRight] };
  }
  return undefined;
}
