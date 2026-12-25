import { assertFraction } from '../core/assert-fraction';
import { assertRange } from '../core/assert-range';
import { assertTile } from '../core/assert-tile';
import type { Point } from '../core/point';
import { randomInt } from '../core/random-int';
import { Tile } from '../core/tile';
import { isFree } from '../pipeline/is-free';
import type { MapStep } from '../pipeline/map-step';
import { Reserve } from '../pipeline/reserve';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { assertVerge } from '../roads/assert-verge';
import { collectLaidRoads } from '../roads/collect-laid-roads';
import { pruneVerge } from '../roads/prune-verge';
import { rebuildRoadMap } from '../roads/rebuild-road-map';
import type { Road } from '../roads/road';
import { stampRoad } from '../roads/stamp-road';
import type { Room } from '../rooms/room';
import { findTrack } from './find-track';
import type { TrackGround } from './find-track';
import type { LayYardTracksOptions } from './lay-yard-tracks-options';

/** What `layYardTracks` adds to the state. */
export interface AddedTracks {
  /** The roads that were there, and the tracks after them, one for each square. */
  roads: Road[];
  /** The tiles where roads and tracks meet. */
  junctions: Point[];
  /** The tiles where roads and tracks reach the border of the map. */
  exits: Point[];
}

/** The tiles no track runs over, whether or not they are reserved. */
const BLOCKED: ReadonlySet<number> = new Set([
  Tile.Wall,
  Tile.Floor,
  Tile.Door,
  Tile.ShallowWater,
  Tile.DeepWater,
  Tile.Reeds,
  Tile.Stone,
  Tile.Grave,
]);

/**
 * A step that lays a track from every square of `placeSquares`, such as a
 * farmyard, to the edge of the map: it leaves through a gap between the
 * buildings and winds off like a road of `layRoads`. It breaks through hedges
 * and crosses lanes, and runs along neither where it can help it, and it keeps
 * off everything reserved, buildings, walls, water, rock and graves. It paints
 * `roadTile` and clears the ground cover of its verge, crops included, so run
 * it last. It adds `roads`, `junctions` and `exits` again, with the tracks
 * after the roads that were there.
 *
 * It needs `rooms`, and does nothing when no square is among them. A square
 * with no way out throws an ordinary `Error`, which `pipeline` answers with a
 * new map. Throws a `RangeError` at once for a bad option.
 */
export function layYardTracks(
  options: LayYardTracksOptions = {},
): MapStep<{ rooms: Room[] } & Partial<AddedTracks>, AddedTracks> {
  const {
    width = { min: 1, max: 1 },
    windiness = 0.5,
    angle = 'random',
    roadTile = Tile.Road,
  } = options;
  assertRange('width', width, 1);
  assertFraction('windiness', windiness);
  if (angle !== 'random' && !Number.isFinite(angle)) {
    throw new RangeError(
      `angle must be a finite number of degrees or 'random', got ${String(angle)}`,
    );
  }
  assertTile('roadTile', roadTile);
  assertVerge('layYardTracks', options);

  return step<{ rooms: Room[] } & Partial<AddedTracks>, AddedTracks>(
    'layYardTracks',
    { needs: ['rooms'], adds: ['roads', 'junctions', 'exits'] },
    (state, { random }) => {
      const { grid, reserved } = state;
      const map = rebuildRoadMap(
        state.roads ?? [],
        grid.width,
        grid.height,
        random,
        windiness,
      );
      const before = Uint8Array.from(map.covered);
      for (const yard of state.rooms) {
        if (yard.kind !== 'square') {
          continue;
        }
        const groundAt = (x: number, y: number): TrackGround => {
          if (
            x >= yard.x &&
            y >= yard.y &&
            x < yard.x + yard.width &&
            y < yard.y + yard.height
          ) {
            return 'open';
          }
          if (
            reserved[y * grid.width + x] !== Reserve.None ||
            (BLOCKED.has(grid.get(x, y)) && !isFree(state, x, y))
          ) {
            return 'blocked';
          }
          return isFree(state, x, y) ? 'open' : 'soft';
        };
        const wide = randomInt(random, width.min, width.max);
        const points = findTrack(map, random, {
          yard,
          width: wide,
          angle,
          groundAt,
        });
        if (!points) {
          throw new Error(
            `layYardTracks found no way for a track ${String(wide)} tiles wide from the square at ${String(yard.x)}, ${String(yard.y)} to the edge of the map: leave more room between the buildings, or make the track narrower`,
          );
        }
        stampRoad(map, 'branch', wide, points);
      }

      const laid = collectLaidRoads(map);
      const added = Uint8Array.from(laid.covered, (tile, at) =>
        tile === 1 && before[at] !== 1 ? 1 : 0,
      );
      added.forEach((tile, at) => {
        const [x, y] = [at % grid.width, Math.floor(at / grid.width)];
        // the yard is paved, and a lane keeps its tile
        if (
          tile === 1 &&
          reserved[at] === Reserve.None &&
          grid.get(x, y) !== Tile.Road
        ) {
          stampTile(state, x, y, roadTile);
        }
      });
      if ((options.clearance ?? 0) + (options.falloff ?? 0) > 0) {
        pruneVerge(state, added, options, random);
      }
      return {
        roads: laid.roads,
        junctions: laid.junctions,
        exits: laid.exits,
      };
    },
  );
}
