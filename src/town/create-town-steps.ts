import { openExits } from '../exits/open-exits';
import type { AnyStep } from '../pipeline/pipeline-chain';
import { layAvenues } from '../planting/lay-avenues';
import type { LayAvenuesOptions } from '../planting/lay-avenues-options';
import { layHedges } from '../planting/lay-hedges';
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

/** What `avenues` are unless they say otherwise: boulevards, the preset's own default. */
const BOULEVARDS = {
  on: 'road',
  roads: 'main',
} as const satisfies LayAvenuesOptions;

/**
 * The steps of a town, in order: `layTownWall` unless `wall` is `false`,
 * `placeSquares` unless `market` is `false`, `layStreets`, `layHedges` when
 * `hedges` is given, `placeBuildings`, `layAvenues` when `avenues` is given,
 * and `openExits` at the gates when there is a wall, unless `gates` is
 * `false`. Avenues on the verge come before the hedges instead, so that the
 * hedges and buildings keep off the trees; on the road they come after the
 * buildings, whose frontage they would break up. Each step takes only its own
 * options; the preset's own defaults are that the gates open every gate as
 * `Road`, and that the avenues stand on the main streets themselves. Every
 * option is checked here, and a bad one throws a `RangeError`.
 */
export function createTownSteps(options: TownStepOptions): AnyStep[] {
  const { wall, market, streets, avenues, hedges, buildings, gates } = options;
  const steps: AnyStep[] = [];
  if (wall !== false) {
    steps.push(layTownWall(wall));
  }
  if (market !== false) {
    steps.push(placeSquares(market));
  }
  steps.push(layStreets(streets));
  const avenueOptions = avenues && { ...BOULEVARDS, ...avenues };
  if (avenueOptions && avenueOptions.on !== 'road') {
    steps.push(layAvenues(avenueOptions));
  }
  if (hedges) {
    steps.push(layHedges(hedges));
  }
  steps.push(placeBuildings(buildings));
  if (avenueOptions && avenueOptions.on === 'road') {
    steps.push(layAvenues(avenueOptions));
  }
  if (wall !== false && gates !== false) {
    steps.push(openExits({ count: EVERY_GATE, ...gates, at: 'gates' }));
  }
  return steps;
}
