/**
 * 1 + the index of the piece of ground, joined along edges, that holds each
 * tile, and 0 where `ground` is 0. `ground` holds a byte per tile, row by row.
 */
export function labelGround(
  ground: Uint8Array,
  width: number,
  height: number,
): Int32Array {
  const label = new Int32Array(width * height);
  let pieces = 0;
  for (let start = 0; start < label.length; ++start) {
    if (label[start] !== 0 || !ground[start]) {
      continue;
    }
    label[start] = ++pieces;
    for (const queue = [start]; queue.length > 0;) {
      const at = queue.pop() as number;
      const x = at % width;
      for (const next of [
        at - width,
        at + width,
        x > 0 ? at - 1 : -1,
        x < width - 1 ? at + 1 : -1,
      ]) {
        if (
          next >= 0 &&
          next < width * height &&
          label[next] === 0 &&
          ground[next]
        ) {
          label[next] = pieces;
          queue.push(next);
        }
      }
    }
  }
  return label;
}
