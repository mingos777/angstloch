import type { BaseOptions } from '../core/base-options';
import type { OpenExitsOptions } from '../exits/open-exits-options';
import type { LayStreetsOptions } from './lay-streets-options';
import type { LayTownWallOptions } from './lay-town-wall-options';
import type { PlaceBuildingsOptions } from './place-buildings-options';
import type { PlaceSquaresOptions } from './place-squares-options';

/**
 * The options of a town that are not its size or its randomness: one key per
 * step of the town, each holding the options of that step.
 */
export interface TownStepOptions {
  /** The town wall and its gates. See `layTownWall`, less its `area` and `count`: a wall round part of a map is a composition of your own. On by default, with the defaults of that step. `false` leaves the wall out, and the town is open on every side that `streets.openSides` names. */
  wall?: Omit<LayTownWallOptions, 'area' | 'count'> | false;
  /** The market square, near the middle of the map, or inside the wall. See `placeSquares`, less its `area` and `count`. On by default, with the defaults of that step. `false` leaves the square out, and the main streets meet a spine instead. */
  market?: Omit<PlaceSquaresOptions, 'area' | 'count'> | false;
  /** The streets and blocks, planned inside the wall. See `layStreets`, less its `area` and `count`. Defaults to the defaults of that step. */
  streets?: Omit<LayStreetsOptions, 'area' | 'count'>;
  /** The buildings along the streets. See `placeBuildings`, less its `area` and `count`. Defaults to the defaults of that step. */
  buildings?: Omit<PlaceBuildingsOptions, 'area' | 'count'>;
  /** How the gates are opened. See `openExits`, less `at`, which is always `'gates'`, and the options only used at the border. Only used when there is a `wall`. Defaults to every gate, as `Road`, the preset's own default; `false` leaves every gate shut, as wall. */
  gates?: Pick<OpenExitsOptions, 'count' | 'tile'> | false;
}

/** The options of `generateTown`. */
export interface TownOptions extends BaseOptions, TownStepOptions {}
