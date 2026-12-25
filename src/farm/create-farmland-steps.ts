import type { AnyStep } from '../pipeline/pipeline-chain';
import { layHedges } from '../planting/lay-hedges';
import type { LayHedgesOptions } from '../planting/lay-hedges-options';
import { plantOrchard } from '../planting/plant-orchard';
import { plantVineyard } from '../planting/plant-vineyard';
import { layStreets } from '../town/lay-streets';
import type { LayStreetsOptions } from '../town/lay-streets-options';
import { placeBuildings } from '../town/place-buildings';
import type { PlaceBuildingsOptions } from '../town/place-buildings-options';
import { placeSquares } from '../town/place-squares';
import type { PlaceSquaresOptions } from '../town/place-squares-options';
import type { FarmlandStepOptions } from './farmland-options';
import { layYardTracks } from './lay-yard-tracks';
import type { LayYardTracksOptions } from './lay-yard-tracks-options';

// the preset's own defaults, where they differ from those of the steps

const LANES: LayStreetsOptions = {
  mainWidth: { min: 2, max: 2 },
  laneWidth: { min: 1, max: 1 },
  blockDepth: { min: 10, max: 22 },
  blockLength: 34,
};

const HEDGES: LayHedgesOptions = { around: 1, split: 0 };

const YARD: PlaceSquaresOptions = {
  width: { min: 8, max: 10 },
  height: { min: 6, max: 7 },
};

const BUILDINGS: PlaceBuildingsOptions = { along: 'squares' };

const TRACK: LayYardTracksOptions = { clearance: 1 };

/** Every field, as plots: the ground inside a hedge, or a block without one. The block of a hedged field is not open, since its hedge stands on it, so a field is never taken twice. */
const FIELDS = ['garden', 'block'];

/** The chance that an orchard takes a field. */
const ORCHARD_CHANCE = 0.3;

/** The chance that a vineyard takes a field that the orchards left. */
const VINEYARD_CHANCE = 0.6;

/**
 * The steps of a farmland, in order: `layStreets` unless `lanes` is `false`,
 * `layHedges` when there are lanes, unless `hedges` is `false`,
 * `placeSquares` unless `yard` is `false`, `placeBuildings` unless `buildings`
 * is `false`, `plantOrchard` unless `orchards` is `false`, `plantVineyard`
 * unless `vineyards` is `false`, and `layYardTracks` when `track` is given and
 * there is a yard. Each step takes only its own options, over the preset's own
 * defaults for it: with lanes the yard and the crops go in the fields, and
 * without them in the whole map. Every option is checked here, and a bad one
 * throws a `RangeError`, as do two crops that would both cover the whole map.
 */
export function createFarmlandSteps(options: FarmlandStepOptions): AnyStep[] {
  const { lanes, hedges, yard, buildings, orchards, vineyards, track } =
    options;
  if (
    lanes === false &&
    orchards !== false &&
    vineyards !== false &&
    !orchards?.area &&
    !vineyards?.area
  ) {
    throw new RangeError(
      'orchards and vineyards would both cover the whole map with lanes: false: give each an area, or set one to false',
    );
  }
  const steps: AnyStep[] = [];
  if (lanes !== false) {
    steps.push(layStreets({ ...LANES, ...lanes }));
    if (hedges !== false) {
      steps.push(layHedges({ ...HEDGES, ...hedges }));
    }
  }
  if (yard !== false) {
    steps.push(
      placeSquares({
        ...YARD,
        ...(lanes !== false &&
          !yard?.area && {
            area: { plots: FIELDS },
            count: { min: 1, max: 1 },
          }),
        ...yard,
      }),
    );
  }
  if (buildings !== false) {
    steps.push(placeBuildings({ ...BUILDINGS, ...buildings }));
  }
  if (orchards !== false) {
    steps.push(
      plantOrchard({
        ...(lanes !== false && {
          area: {
            plots: FIELDS,
            ...(!orchards?.count && { chance: ORCHARD_CHANCE }),
          },
        }),
        ...orchards,
      }),
    );
  }
  if (vineyards !== false) {
    steps.push(
      plantVineyard({
        ...(lanes !== false && {
          area: {
            plots: FIELDS,
            ...(!vineyards?.count && { chance: VINEYARD_CHANCE }),
          },
        }),
        ...vineyards,
      }),
    );
  }
  if (track && yard !== false) {
    steps.push(layYardTracks({ ...TRACK, ...track }));
  }
  return steps;
}
