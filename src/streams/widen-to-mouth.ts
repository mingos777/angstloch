/**
 * The widths of a stream of `count` tiles that widens evenly over its last
 * `length` tiles, from `width` to `mouthWidth` at the last of them. A stream
 * shorter than that widens from its first tile on.
 */
export function widenToMouth(
  count: number,
  width: number,
  length: number,
  mouthWidth: number,
): number[] {
  const span = Math.max(1, Math.min(length, count - 1));
  return Array.from({ length: count }, (_, index) => {
    const along = Math.max(0, 1 - (count - 1 - index) / span);
    return Math.round(width + (mouthWidth - width) * along);
  });
}
