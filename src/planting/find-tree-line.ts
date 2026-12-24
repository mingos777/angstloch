import type { Area } from '../core/area';
import type { Avenue } from './avenue';

/**
 * How many tiles in from a side of a block (0 the top, then clockwise) the
 * trees of an avenue stand, or nothing when none stand there: the furthest,
 * where there are several. Only the avenues of streets that run along that
 * side count, not one that ends at it. A strip of ground may lie between the
 * street and the block, and then the trees stand less far in than their
 * setback.
 */
export function findTreeLine(
  block: Area,
  side: number,
  avenues: readonly Avenue[],
): number | undefined {
  const across = side % 2 === 0;
  let found: number | undefined;
  for (const { road, on, setback, trees } of avenues) {
    if (
      on !== 'verge' ||
      !('area' in road) ||
      road.orientation !== (across ? 'horizontal' : 'vertical')
    ) {
      continue;
    }
    const { area } = road;
    // the strip between the two, below 0 for a street on another side
    const strip =
      [
        block.y - area.y - area.height,
        area.x - block.x - block.width,
        area.y - block.y - block.height,
        block.x - area.x - area.width,
      ][side] ?? -1;
    const line = setback - strip;
    if (
      strip >= 0 &&
      line >= 0 &&
      trees.some(
        ({ x, y }) =>
          x >= block.x &&
          y >= block.y &&
          x < block.x + block.width &&
          y < block.y + block.height,
      )
    ) {
      found = Math.max(found ?? 0, line);
    }
  }
  return found;
}
