import type { Area } from '../core/area';
import { boundsOf } from '../core/bounds-of';
import type { Point } from '../core/point';

/** Ground that a building was left out of, for `growLots`. */
export interface EmptyFootprint {
  /** The first and the last tile along its front. */
  start: number;
  end: number;
  /** How far back from the line of the front it starts, and how deep it was. */
  setback: number;
  depth: number;
  /** The tile `back` tiles back from the line, at `along`. */
  at: (along: number, back: number) => Point;
  /** Whether a tile is free ground that the lot may take. */
  isOpen: (x: number, y: number) => boolean;
}

/**
 * Measures the empty lots once every building stands: each is the footprint of
 * a building left out, grown away from the road a row at a time, while the
 * whole row is open. The lots take a row each in turn, so two that lie back to
 * back meet half way, and no two overlap. A footprint that a later building or
 * an earlier lot took ground from ends short of it, and is no lot when fewer
 * than `minDepth` rows are left, or its own depth when that is less.
 */
export function growLots(
  footprints: readonly EmptyFootprint[],
  minDepth: number,
): Area[] {
  const taken = new Set<string>();
  const keyOf = ({ x, y }: Point) => `${String(x)},${String(y)}`;
  /** The tiles of a row of the footprint, or nothing when one is not to be had. */
  const rowAt = (
    { start, end, at, isOpen }: EmptyFootprint,
    back: number,
  ): Point[] | undefined => {
    const row = Array.from({ length: end - start + 1 }, (_, i) =>
      at(start + i, back),
    );
    return row.every(
      (tile) => isOpen(tile.x, tile.y) && !taken.has(keyOf(tile)),
    )
      ? row
      : undefined;
  };
  const take = (row: readonly Point[]) => {
    for (const tile of row) {
      taken.add(keyOf(tile));
    }
  };

  const lots: { footprint: EmptyFootprint; rows: number; done: boolean }[] = [];
  for (const footprint of footprints) {
    const rows: Point[][] = [];
    while (rows.length < footprint.depth) {
      const row = rowAt(footprint, footprint.setback + rows.length);
      if (!row) {
        break;
      }
      rows.push(row);
    }
    if (rows.length > 0 && rows.length >= Math.min(minDepth, footprint.depth)) {
      rows.forEach(take);
      lots.push({
        footprint,
        rows: rows.length,
        done: rows.length < footprint.depth,
      });
    }
  }
  while (lots.some(({ done }) => !done)) {
    for (const lot of lots.filter(({ done }) => !done)) {
      const row = rowAt(lot.footprint, lot.footprint.setback + lot.rows);
      if (row) {
        take(row);
        lot.rows += 1;
      } else {
        lot.done = true;
      }
    }
  }
  return lots.map(({ footprint: { at, start, end, setback }, rows }) =>
    boundsOf([at(start, setback), at(end, setback + rows - 1)]),
  );
}
