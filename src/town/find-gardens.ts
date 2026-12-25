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
  /** Those of the `sections` that a square lies in: the ground of a yard, which is built on all round the square whatever `built` says. */
  yards: Area[];
  /** The openings in the hedge round it. */
  openings: Area[];
  /** The opening in a hedge across it. */
  splitOpening?: Area;
}

const holds = (outer: Area, inner: Area) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

/** The blocks of `hedges` with a hedge round them, moved by the corner of `box`, each `built` as `takes` says. The `squares` are in the coordinates of the box already. */
export function findGardens(
  hedges: readonly Hedge[],
  box: Point,
  takes: (hedge: Hedge) => boolean,
  squares: readonly Area[] = [],
): Garden[] {
  const shift = (area: Area): Area => ({
    ...area,
    x: area.x - box.x,
    y: area.y - box.y,
  });
  return hedges
    .filter(({ around }) => around)
    .map((hedge) => {
      const sections = hedge.sections.map(shift);
      return {
        block: shift(hedge.block),
        built: takes(hedge),
        sections,
        yards: sections.filter((section) =>
          squares.some((square) => holds(section, square)),
        ),
        openings: hedge.openings.map(shift),
        ...(hedge.splitOpening && { splitOpening: shift(hedge.splitOpening) }),
      };
    });
}
