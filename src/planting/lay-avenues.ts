import { assertFraction } from '../core/assert-fraction';
import { assertRange } from '../core/assert-range';
import { assertTile } from '../core/assert-tile';
import { assertWholeNumber } from '../core/assert-whole-number';
import { randomInt } from '../core/random-int';
import { Tile } from '../core/tile';
import type { MapStep } from '../pipeline/map-step';
import { step } from '../pipeline/step';
import type { Road } from '../roads/road';
import type { Street } from '../rooms/street';
import type { TownWall } from '../rooms/town-wall';
import { findRoadAvenue } from './find-road-avenue';
import { findStreetAvenue } from './find-street-avenue';
import type { Avenue } from './avenue';
import { createOpeningCheck } from './create-opening-check';
import type { Hedge } from './hedge';
import type { LayAvenuesOptions } from './lay-avenues-options';
import { leadsOutOfGate } from './leads-out-of-gate';
import { measureRoadDistance } from './measure-road-distance';
import { pickAvenueSpots } from './pick-avenue-spots';
import { plantAvenue } from './plant-avenue';

/** What `layAvenues` uses from the steps before it. */
type AvenuesIn = Partial<{
  streets: Street[];
  roads: Road[];
  hedges: Hedge[];
  townWalls: TownWall[];
  avenues: Avenue[];
}>;

/** The largest `setback`: the distances to the roads are kept in bytes. */
const MAX_SETBACK = 250;

/**
 * A step that lays avenues: rows of trees along the roads, evenly spaced and
 * in pairs across the road, on the verge or on the outer tiles of the road
 * itself. It reads the streets of `layStreets` from `streets` and the roads
 * and paths of `layRoads` and `layClearingPaths` from `roads`, where the
 * latter count as lanes; a map with neither gets no trees. The streets that
 * `layStreets` lays on through the gates of a town wall, read from
 * `townWalls`, get none outside the wall. On the verge the
 * trees go on free ground only. On the road they never cut it, and never
 * stand in the mouth of a side street. No tree stands in front of a door, an
 * opening or a gate, nor in an opening of the hedges of `layHedges`, read from
 * `hedges`.
 *
 * It adds `avenues`, appended to those of the steps before it, which
 * `layHedges` reads to tell the trees apart. It reserves nothing, but its trees are no ground cover,
 * so no later step prunes them or builds over them. With `on: 'road'` run it
 * after `placeBuildings`, which builds along `Road` tiles and would find its
 * frontage broken by the trees. Throws a `RangeError` at once for a bad
 * option.
 */
export function layAvenues(
  options: LayAvenuesOptions = {},
): MapStep<AvenuesIn, { avenues: Avenue[] }> {
  const {
    spacing = { min: 2, max: 3 },
    sides = 'both',
    roads = 'all',
    chance = 1,
    on = 'verge',
    setback = 0,
    tile = Tile.Tree,
  } = options;
  assertRange('spacing', spacing, 0);
  assertOneOf('sides', sides, ['one', 'both']);
  assertOneOf('roads', roads, ['main', 'all']);
  assertFraction('chance', chance);
  assertOneOf('on', on, ['verge', 'road']);
  assertWholeNumber('setback', setback, 0);
  if (setback > MAX_SETBACK) {
    throw new RangeError(
      `setback must be at most ${String(MAX_SETBACK)}, got ${String(setback)}`,
    );
  }
  assertTile('tile', tile);

  return step<AvenuesIn, { avenues: Avenue[] }>(
    'layAvenues',
    { adds: ['avenues'] },
    (state, { random }) => {
      const { grid } = state;
      const offset = on === 'verge' ? setback + 1 : 0;
      const distance = measureRoadDistance(grid, offset + 1);
      const gates = (state.townWalls ?? []).flatMap((wall) => wall.gates);
      const along = [
        ...(state.streets ?? [])
          .filter(
            (street) =>
              (roads === 'all' || street.rank === 'main') &&
              !gates.some((gate) => leadsOutOfGate(street, gate)),
          )
          .map((street) => ({
            road: street,
            rows: findStreetAvenue(street, offset),
          })),
        ...(roads === 'all' ? (state.roads ?? []) : []).map((road) => ({
          road,
          rows: findRoadAvenue(road, offset, distance, grid),
        })),
      ];
      const avenues = [...(state.avenues ?? [])];
      const blocksOpening = createOpeningCheck(
        state,
        2,
        (state.hedges ?? []).flatMap(({ openings }) => openings),
      );
      const planted = new Uint8Array(grid.width * grid.height);
      for (const { road, rows } of along) {
        const { length, sides: both } = rows;
        if (random() >= chance) {
          continue;
        }
        const gap = randomInt(random, spacing.min, spacing.max);
        const chosen = sides === 'both' ? both : [both[random() < 0.5 ? 0 : 1]];
        const trees = chosen.flatMap((spots) =>
          plantAvenue(
            state,
            pickAvenueSpots(spots, length, gap),
            distance,
            planted,
            {
              tile,
              on,
              offset,
              minWidth: sides === 'both' ? 3 : 2,
              touching: gap === 0,
            },
            blocksOpening,
          ),
        );
        if (trees.length > 0) {
          avenues.push({
            road,
            on,
            setback: on === 'verge' ? setback : 0,
            trees,
          });
        }
      }
      return { avenues };
    },
  );
}

/** Throws a `RangeError` unless the value is one of `allowed`. */
function assertOneOf(
  name: string,
  value: string,
  allowed: readonly string[],
): void {
  if (!allowed.includes(value)) {
    throw new RangeError(
      `${name} must be one of ${allowed.join(', ')}, got ${value}`,
    );
  }
}
