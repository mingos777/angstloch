import { openExits } from '../exits/open-exits';
import type { AnyStep } from '../pipeline/pipeline-chain';
import { layStreets } from './lay-streets';
import { layTownWall } from './lay-town-wall';
import { placeBuildings } from './place-buildings';
import { placeSquares } from './place-squares';
import type { TownStepOptions } from './town-options';

/** Every gate: more than a wall can have. */
const EVERY_GATE = {
  min: Number.MAX_SAFE_INTEGER,
  max: Number.MAX_SAFE_INTEGER,
};

/**
 * The steps of a town, in order: `layTownWall` unless `wall` is `false`,
 * `placeSquares` unless `market` is `false`, `layStreets`, `placeBuildings`,
 * and `openExits` at the gates when there is a wall, unless `gates` is
 * `false`. Each step takes only its own options; the gates open every gate as
 * `Road` unless `gates` says otherwise, the preset's own default. Every option
 * is checked here, and a bad one throws a `RangeError`.
 */
export function createTownSteps(options: TownStepOptions): AnyStep[] {
  const { wall, market, streets, buildings, gates } = options;
  const steps: AnyStep[] = [];
  if (wall !== false) {
    steps.push(layTownWall(wall));
  }
  if (market !== false) {
    steps.push(placeSquares(market));
  }
  steps.push(layStreets(streets), placeBuildings(buildings));
  if (wall !== false && gates !== false) {
    steps.push(openExits({ count: EVERY_GATE, ...gates, at: 'gates' }));
  }
  return steps;
}
