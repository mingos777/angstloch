import type { Area } from '../core/area';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import type { Plot } from '../pipeline/plot';
import type { Avenue } from '../planting/avenue';
import type { Hedge } from '../planting/hedge';
import type { Exit } from '../rooms/exit';
import type { Room } from '../rooms/room';
import type { RoomGroup } from '../rooms/room-group';
import type { RoomShape } from '../rooms/room-shape';
import type { TownWall } from '../rooms/town-wall';
import { createTownSteps } from './create-town-steps';
import type { Street } from '../rooms/street';
import type { StreetEnd } from './street-end';
import type { TownOptions } from './town-options';
import type { TownResult } from './town-result';

/**
 * Generates a town, a ready-made composition of steps on a map of grass:
 * `layTownWall` lays a wall with gates round the map, unless `wall` is
 * `false`, `placeSquares` the market square, unless `market` is `false`,
 * `layStreets` the streets inside the wall, leading from the gates to the
 * square and on through the gates, `placeBuildings` the buildings along them,
 * `layAvenues` and `layHedges` plant trees along the streets and hedges round
 * the blocks when `avenues` and `hedges` ask for them, and `openExits` opens the gates as road, unless `gates` is `false`. The map
 * is built again, up to 3 times in all, when a step throws. For other
 * compositions, a town in part of a map or a village, run the steps with
 * `pipeline`.
 */
export function generateTown(options: TownOptions): TownResult {
  const { width, height, random } = options;
  const run = pipeline(
    emptyMap({ width, height, tile: Tile.Grass }),
    createTownSteps(options),
    { random },
  );
  // a step that was left out added nothing
  const extras: Partial<{
    townWalls: TownWall[];
    streets: Street[];
    blocks: Area[];
    streetEnds: StreetEnd[];
    plots: Plot[];
    avenues: Avenue[];
    hedges: Hedge[];
    exits: Point[];
    rooms: Room[];
    roomShapes: RoomShape[];
    roomExits: Exit[];
    roomGroups: RoomGroup[];
  }> = run;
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
    roomGroups: extras.roomGroups ?? [],
    attempts: run.attempts,
    failures: run.failures,
  };
}
