import { placeTemplates } from '../forest/place-templates';
import { plantTrees } from '../forest/plant-trees';
import type { AnyStep } from '../pipeline/pipeline-chain';
import { layFootbridges } from '../streams/lay-footbridges';
import { layStreams } from '../streams/lay-streams';
import { floodSwamp } from '../wetlands/flood-swamp';
import type { SwampStepOptions } from './swamp-options';

/**
 * The steps of a swamp, in the order that they need: `plantTrees`, then
 * `layStreams` when streams are given, `floodSwamp`, `placeTemplates` when
 * templates are given, and `layFootbridges` when there are streams, unless
 * `footbridges` is `false`. The streams come before the flood, which leaves
 * their water as it is. Each step takes only its own options. Every option is checked here, and a bad one
 * throws a `RangeError`.
 */
export function createSwampSteps(options: SwampStepOptions): AnyStep[] {
  const { trees, streams, swamp, templates, footbridges } = options;
  const steps: AnyStep[] = [plantTrees(trees)];
  if (streams) {
    steps.push(layStreams(streams));
  }
  steps.push(floodSwamp(swamp));
  if (templates) {
    steps.push(placeTemplates(templates));
  }
  if (streams && footbridges !== false) {
    steps.push(layFootbridges(footbridges));
  }
  return steps;
}
