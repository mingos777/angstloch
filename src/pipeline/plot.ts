import type { Area } from '../core/area';

/**
 * A piece of ground that a step marked for a later step to fill, in the
 * `plots` of the state: a step with an `area` works in the open plots of the
 * kinds that `area.plots` names.
 */
export interface Plot {
  /** What the ground is, for a later step to choose by: `'block'` for a block of `layStreets`, `'garden'` for the ground inside a hedge of `layHedges`, `'lot'` for one that `placeBuildings` left empty, or a kind of your own. */
  kind: string;
  /** The rectangle of ground, in the coordinates of the map. */
  area: Area;
  /** The name of the step that claimed the plot, or a plot marked by then that overlaps it. Absent while nothing has. */
  usedBy?: string;
}
