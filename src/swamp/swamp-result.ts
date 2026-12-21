import type { Grid } from '../core/grid';
import type { Point } from '../core/point';
import type { ForestTemplate } from '../forest/forest-template';
import type { PipelineFailure } from '../pipeline/pipeline-failure';
import type { Road } from '../roads/road';

export interface SwampResult {
  /** The generated map. */
  grid: Grid;
  /** The streams that were laid, with their centerlines and widths, the water flowing from the first point to the last. Empty without the `streams` option. */
  streams: Road[];
  /** The footbridges, one point per bridge, at the tile nearest to its middle. Empty without streams. */
  bridges: Point[];
  /** The templates that were placed, with the box each one fills. Empty without the `templates` option. */
  templates: ForestTemplate[];
  /** How many times the swamp was built, 1 or more: a map is built again when a step throws, up to 3 in all. */
  attempts: number;
  /** One entry per failed attempt, also when a later attempt succeeded. */
  failures: PipelineFailure[];
}
