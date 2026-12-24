import { openExits } from '../exits/open-exits';
import type { AnyStep } from '../pipeline/pipeline-chain';
import { layAvenues } from '../planting/lay-avenues';
import type { LayAvenuesOptions } from '../planting/lay-avenues-options';
import { layHedges } from '../planting/lay-hedges';
import type { LayHedgesOptions } from '../planting/lay-hedges-options';
import { layStreets } from '../town/lay-streets';
import type { LayStreetsOptions } from '../town/lay-streets-options';
import { layTownWall } from '../town/lay-town-wall';
import type { LayTownWallOptions } from '../town/lay-town-wall-options';
import type { GraveyardStepOptions } from './graveyard-options';
import { placeGraves } from './place-graves';
import { placeTombs } from './place-tombs';

/** Every gate: more than a wall can have. */
const EVERY_GATE = {
  min: Number.MAX_SAFE_INTEGER,
  max: Number.MAX_SAFE_INTEGER,
};

// the preset's own defaults, where they differ from those of the steps

const WALL: LayTownWallOptions = { inset: 0, gateWidth: { min: 2, max: 2 } };

/** How many gates the wall gets, when `gates` does not say it for each side. */
const TOTAL_GATES = { min: 1, max: 2 };

const PATHS: LayStreetsOptions = {
  mainWidth: { min: 2, max: 2 },
  laneWidth: { min: 1, max: 1 },
  irregularity: 0.1,
  throughGates: false,
};

const AVENUES: LayAvenuesOptions = { roads: 'main' };

const HEDGES: LayHedgesOptions = { around: 0.25, split: 0.1 };

/**
 * The steps of a graveyard, in order: `layTownWall` unless `wall` is `false`,
 * `layStreets`, `layAvenues` unless `avenues` is `false`, `layHedges` unless
 * `hedges` is `false`, `placeTombs` unless `tombs` is `false`, `placeGraves`,
 * and `openExits` at the gates when there is a wall, unless `gates` is
 * `false`. Each step takes only its own options, over the preset's own
 * defaults for it. Every option is checked here, and a bad one throws a
 * `RangeError`.
 */
export function createGraveyardSteps(options: GraveyardStepOptions): AnyStep[] {
  const { wall, paths, avenues, hedges, tombs, graves, gates } = options;
  const steps: AnyStep[] = [];
  if (wall !== false) {
    steps.push(
      layTownWall({
        ...WALL,
        ...(wall?.gates === undefined && { totalGates: TOTAL_GATES }),
        ...wall,
      }),
    );
  }
  steps.push(layStreets({ ...PATHS, ...paths }));
  if (avenues !== false) {
    steps.push(layAvenues({ ...AVENUES, ...avenues }));
  }
  if (hedges !== false) {
    steps.push(layHedges({ ...HEDGES, ...hedges }));
  }
  if (tombs !== false) {
    steps.push(placeTombs(tombs));
  }
  steps.push(placeGraves(graves));
  if (wall !== false && gates !== false) {
    steps.push(openExits({ count: EVERY_GATE, ...gates, at: 'gates' }));
  }
  return steps;
}
