import type { Area } from '../core/area';
import type { Point } from '../core/point';
import type { Hedge } from '../planting/hedge';

/** What `layBuildings` knows of a block with a hedge round it, in the coordinates of its map. */
export interface Garden {
  /** The whole block, the hedge and the ground outside it included. */
  block: Area;
  /** Whether it takes buildings. */
  built: boolean;
  /** The ground inside the hedges. */
  sections: Area[];
  /** The openings in the hedge round it. */
  openings: Area[];
  /** The opening in a hedge across it. */
  splitOpening?: Area;
}

/** The blocks of `hedges` with a hedge round them, moved by the corner of `box`, each `built` as `takes` says. */
export function findGardens(
  hedges: readonly Hedge[],
  box: Point,
  takes: (hedge: Hedge) => boolean,
): Garden[] {
  const shift = (area: Area): Area => ({
    ...area,
    x: area.x - box.x,
    y: area.y - box.y,
  });
  return hedges
    .filter(({ around }) => around)
    .map((hedge) => ({
      block: shift(hedge.block),
      built: takes(hedge),
      sections: hedge.sections.map(shift),
      openings: hedge.openings.map(shift),
      ...(hedge.splitOpening && { splitOpening: shift(hedge.splitOpening) }),
    }));
}
