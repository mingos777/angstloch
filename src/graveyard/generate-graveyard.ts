import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import type { TownWall } from '../rooms/town-wall';
import { createGraveyardSteps } from './create-graveyard-steps';
import type { GraveyardOptions } from './graveyard-options';
import type { GraveyardResult } from './graveyard-result';

/**
 * Generates a graveyard, a ready-made composition of steps on a map of grass:
 * `layTownWall` lays a wall with gates round the map, unless `wall` is
 * `false`, `layStreets` the paths inside it, `layAvenues` trees along the main
 * paths and `layHedges` hedges round some blocks, unless `avenues` or `hedges`
 * is `false`, `placeTombs` tombs along the paths, unless `tombs` is `false`,
 * `placeGraves` the graves in the blocks, and `openExits` opens the gates as
 * road, unless `gates` is `false`. The map is built again, up to 3 times in
 * all, when a step throws. For other compositions, such as a churchyard in part
 * of a map, run the steps with `pipeline`.
 */
export function generateGraveyard(options: GraveyardOptions): GraveyardResult {
  const { width, height, random } = options;
  const run = pipeline(
    emptyMap({ width, height, tile: Tile.Grass }),
    createGraveyardSteps(options),
    { random },
  );
  // a step that was left out added nothing
  const extras = run as unknown as Partial<GraveyardResult> & {
    townWalls?: TownWall[];
  };
  const wall = extras.townWalls?.[0];
  return {
    grid: run.grid,
    ...(wall && { wall }),
    streets: extras.streets ?? [],
    blocks: extras.blocks ?? [],
    streetEnds: extras.streetEnds ?? [],
    plots: extras.plots ?? [],
    avenues: extras.avenues ?? [],
    hedges: extras.hedges ?? [],
    exits: extras.exits ?? [],
    rooms: extras.rooms ?? [],
    roomShapes: extras.roomShapes ?? [],
    roomExits: extras.roomExits ?? [],
    graves: extras.graves ?? [],
    attempts: run.attempts,
    failures: run.failures,
  };
}
