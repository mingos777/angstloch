import type { Road } from './road';

/** The width of a road in tiles at the tile of its centerline with the given index. */
export function roadWidthAt(
  { width, widths }: Pick<Road, 'width' | 'widths'>,
  index: number,
): number {
  return widths?.[index] ?? width;
}
