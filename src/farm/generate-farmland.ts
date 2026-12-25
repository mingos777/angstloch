import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { createFarmlandSteps } from './create-farmland-steps';
import type { FarmlandOptions } from './farmland-options';
import type { FarmlandResult } from './farmland-result';

/**
 * Generates farmland, a ready-made composition of steps on a map of grass:
 * `layStreets` lays lanes with fields between them and `layHedges` hedges
 * round the fields, unless `lanes` or `hedges` is `false`, `placeSquares` a
 * farmyard in one of the fields, `placeBuildings` the farm buildings round it,
 * `plantOrchard` orchards and `plantVineyard` vineyards in some of the other
 * fields, each unless its key is `false`, and `layYardTracks` a track from the
 * yard to the edge of the map when `track` is given. The fields nothing takes
 * stay grass. The map is built again, up to 3 times in all, when a step
 * throws. For other compositions, run the steps with `pipeline`.
 */
export function generateFarmland(options: FarmlandOptions): FarmlandResult {
  const { width, height, random } = options;
  const run = pipeline(
    emptyMap({ width, height, tile: Tile.Grass }),
    createFarmlandSteps(options),
    { random },
  );
  // a step that was left out added nothing
  const extras = run as unknown as Partial<FarmlandResult>;
  return {
    grid: run.grid,
    streets: extras.streets ?? [],
    blocks: extras.blocks ?? [],
    streetEnds: extras.streetEnds ?? [],
    hedges: extras.hedges ?? [],
    plots: extras.plots ?? [],
    rooms: extras.rooms ?? [],
    roomShapes: extras.roomShapes ?? [],
    roomExits: extras.roomExits ?? [],
    roomGroups: extras.roomGroups ?? [],
    roads: extras.roads ?? [],
    exits: extras.exits ?? [],
    attempts: run.attempts,
    failures: run.failures,
  };
}
