import type { BaseOptions } from '../core/base-options';
import type { LayHedgesOptions } from '../planting/lay-hedges-options';
import type { PlantOrchardOptions } from '../planting/plant-orchard-options';
import type { PlantVineyardOptions } from '../planting/plant-vineyard-options';
import type { LayStreetsOptions } from '../town/lay-streets-options';
import type { PlaceBuildingsOptions } from '../town/place-buildings-options';
import type { PlaceSquaresOptions } from '../town/place-squares-options';
import type { LayYardTracksOptions } from './lay-yard-tracks-options';

/**
 * The options of a farmland that are not its size or its randomness: one key
 * per step of the farmland, each holding the options of that step.
 */
export interface FarmlandStepOptions {
  /** The lanes and the fields between them. See `layStreets`, less its `area` and `count`. On by default, with the defaults of that step but the preset's own: a `mainWidth` of 2, a `laneWidth` of 1, a `blockDepth` of 10 to 22 and a `blockLength` of 34. `false` lays none, and no hedges either: a farmstead in the open. */
  lanes?: Omit<LayStreetsOptions, 'area' | 'count'> | false;
  /** Hedges round the fields, and across them. See `layHedges`. Only used with `lanes`. On by default, with the defaults of that step but the preset's own: `around` is 1 and `split` 0. `false` lays none. */
  hedges?: LayHedgesOptions | false;
  /** The farmyard. See `placeSquares`. On by default, with the defaults of that step but the preset's own: a `width` of 8 to 10 and a `height` of 6 to 7, and, with `lanes`, an `area` of one field, hedged or not, so its `area` is `{ plots: ['garden', 'block'] }` and its `count` 1. `false` leaves it out. */
  yard?: PlaceSquaresOptions | false;
  /** The farm buildings, and their templates. See `placeBuildings`, less its `area` and `count`. On by default, with the defaults of that step but the preset's own: `along` is `'squares'`, so that they stand round the yard only. `false` builds none. */
  buildings?: Omit<PlaceBuildingsOptions, 'area' | 'count'> | false;
  /** The orchards. See `plantOrchard`. On by default, with the defaults of that step but the preset's own: with `lanes`, an `area` of the fields, as that of `yard`, with a `chance` of 0.3. `false` plants none. */
  orchards?: PlantOrchardOptions | false;
  /** The vineyards. See `plantVineyard`. On by default, with the defaults of that step but the preset's own: with `lanes`, an `area` of the fields, as that of `yard`, with a `chance` of 0.6 for those the orchards left. `false` plants none. */
  vineyards?: PlantVineyardOptions | false;
  /** A track from the yard to the edge of the map. See `layYardTracks`. Only used with a `yard`. Off by default; `{}` lays one with the defaults of that step but the preset's own: a `clearance` of 1. */
  track?: LayYardTracksOptions | false;
}

/** The options of `generateFarmland`. */
export interface FarmlandOptions extends BaseOptions, FarmlandStepOptions {}
