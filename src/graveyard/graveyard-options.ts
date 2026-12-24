import type { BaseOptions } from '../core/base-options';
import type { OpenExitsOptions } from '../exits/open-exits-options';
import type { LayAvenuesOptions } from '../planting/lay-avenues-options';
import type { LayHedgesOptions } from '../planting/lay-hedges-options';
import type { LayStreetsOptions } from '../town/lay-streets-options';
import type { LayTownWallOptions } from '../town/lay-town-wall-options';
import type { PlaceGravesOptions } from './place-graves-options';
import type { PlaceTombsOptions } from './place-tombs-options';

/**
 * The options of a graveyard that are not its size or its randomness: one key
 * per step of the graveyard, each holding the options of that step.
 */
export interface GraveyardStepOptions {
  /** The outer wall and its gates. See `layTownWall`, less its `area` and `count`. On by default, with the defaults of that step but the preset's own: `inset` 0, the wall at the edge of the map, a `gateWidth` of 2, and 1 to 2 gates in all (`totalGates`), unless `gates` is given. `false` leaves the wall out, and the paths run off every side that `paths.openSides` names. */
  wall?: Omit<LayTownWallOptions, 'area' | 'count'> | false;
  /** The paths and the blocks between them. See `layStreets`, less its `area` and `count`. Defaults to the defaults of that step but the preset's own: a `mainWidth` of 2, a `laneWidth` of 1, an `irregularity` of 0.1, and `throughGates` false, so that the paths stop at the gates. */
  paths?: Omit<LayStreetsOptions, 'area' | 'count'>;
  /** Rows of trees along the paths. See `layAvenues`. On by default, with the defaults of that step but the preset's own: `roads` is `'main'`. `false` plants none. */
  avenues?: LayAvenuesOptions | false;
  /** Hedges round and across the blocks. See `layHedges`. On by default, with the defaults of that step but the preset's own: `around` is 0.25 and `split` 0.1. `false` lays none. */
  hedges?: LayHedgesOptions | false;
  /** The tombs along the paths, and their templates. See `placeTombs`, less its `area`. On by default, with the defaults of that step. `false` builds none. */
  tombs?: Omit<PlaceTombsOptions, 'area'> | false;
  /** The graves in the blocks, with their trees and templates. See `placeGraves`, less its `area` and `count`. Defaults to the defaults of that step. */
  graves?: Omit<PlaceGravesOptions, 'area' | 'count'>;
  /** How the gates are opened. See `openExits`, less `at`, which is always `'gates'`, and the options only used at the border. Only used when there is a `wall`. Defaults to every gate, as `Road`, the preset's own default; `false` leaves every gate shut, as wall. */
  gates?: Pick<OpenExitsOptions, 'count' | 'tile'> | false;
}

/** The options of `generateGraveyard`. */
export interface GraveyardOptions extends BaseOptions, GraveyardStepOptions {}
