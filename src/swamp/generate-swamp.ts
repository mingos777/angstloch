import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import type { ForestTemplate } from '../forest/forest-template';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import type { Road } from '../roads/road';
import { createSwampSteps } from './create-swamp-steps';
import type { SwampOptions } from './swamp-options';
import type { SwampResult } from './swamp-result';

/**
 * Generates a swamp, a ready-made composition of steps on grass: noise decides
 * where the trees grow (`plantTrees`), streams are laid when given
 * (`layStreams`), a second noise floods the ground into deep and shallow
 * water, reeds and mud, leaving some trees standing in the water
 * (`floodSwamp`), then come the templates (`placeTemplates`) and the
 * footbridges across the streams (`layFootbridges`), as far as their options
 * are given. The map is built again, up to 3 times in all, when a step throws,
 * which is what happens to a template that finds no place. For other
 * compositions, run the steps with `pipeline`.
 */
export function generateSwamp(options: SwampOptions): SwampResult {
  const { width, height, random } = options;
  const run = pipeline(
    emptyMap({ width, height, tile: Tile.Grass }),
    createSwampSteps(options),
    { random },
  );
  // a step that was left out added nothing
  const extras: Partial<{
    streams: Road[];
    bridges: Point[];
    templates: ForestTemplate[];
  }> = run as unknown as object;
  return {
    grid: run.grid,
    streams: extras.streams ?? [],
    bridges: extras.bridges ?? [],
    templates: extras.templates ?? [],
    attempts: run.attempts,
    failures: run.failures,
  };
}
