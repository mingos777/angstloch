import type { Area } from '../core/area';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import type { Exit } from '../rooms/exit';
import type { Room } from '../rooms/room';
import type { RoomGroup } from '../rooms/room-group';
import type { RoomShape } from '../rooms/room-shape';
import type { TownWall } from '../rooms/town-wall';
import { createTownSteps } from './create-town-steps';
import type { Street } from './street';
import type { StreetEnd } from './street-end';
import type { TownOptions } from './town-options';
import type { TownResult } from './town-result';

/**
 * Generates a town, a ready-made composition of steps on a map of grass:
 * `layTownWall` lays a wall with gates round the map, unless `wall` is
 * `false`, `placeSquares` the market square, unless `market` is `false`,
 * `layStreets` the streets inside the wall, leading from the gates to the
 * square and on through the gates, `placeBuildings` the buildings along them,
 * and `openExits` opens the gates as road, unless `gates` is `false`. The map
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
    exits: Point[];
    rooms: Room[];
    roomShapes: RoomShape[];
    roomExits: Exit[];
    roomGroups: RoomGroup[];
  }> = run as unknown as object;
  const wall = extras.townWalls?.[0];
  return {
    grid: run.grid,
    ...(wall && { wall }),
    streets: extras.streets ?? [],
    blocks: extras.blocks ?? [],
    streetEnds: extras.streetEnds ?? [],
    exits: extras.exits ?? [],
    rooms: extras.rooms ?? [],
    roomShapes: extras.roomShapes ?? [],
    roomExits: extras.roomExits ?? [],
    roomGroups: extras.roomGroups ?? [],
    attempts: run.attempts,
    failures: run.failures,
  };
}
