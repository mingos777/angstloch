import type { Area } from '../core/area';
import { assertFraction } from '../core/assert-fraction';
import { assertRange } from '../core/assert-range';
import { assertTile } from '../core/assert-tile';
import { Tile } from '../core/tile';
import type { MapStep } from '../pipeline/map-step';
import type { Plot } from '../pipeline/plot';
import { step } from '../pipeline/step';
import type { Avenue } from './avenue';
import type { Hedge } from './hedge';
import { hedgeBlock } from './hedge-block';
import type { HedgeSettings } from './hedge-block';
import type { LayHedgesOptions } from './lay-hedges-options';

/** What `layHedges` uses from the steps before it. */
interface HedgesIn {
  blocks: Area[];
  hedges?: Hedge[];
  avenues?: Avenue[];
}

/** What `layHedges` adds. */
interface HedgesOut {
  hedges: Hedge[];
  /** The plots of ground, those of the steps before first: each section inside a hedge round a block is one, of kind `'garden'`. */
  plots: Plot[];
}

/**
 * A step that lays hedges in the blocks of `layStreets`: round a block by the
 * chance `around`, on its outermost tiles, with openings onto the streets,
 * and across a block by the chance `split`, with an opening from one half to
 * the other. A side of a block against a wall or the edge of the map needs no
 * hedge and gets none, and two blocks that touch share one. On a side where the trees of an avenue
 * stand (`avenues`, of `layAvenues`), it stands behind them or on their line,
 * whatever their setback. Hedges take free
 * tiles only, and go round what is there.
 *
 * It needs `blocks`, so it must come after `layStreets`, and adds `hedges`,
 * appended to those of the steps before it, which `layAvenues` reads to keep
 * its trees out of the openings. The ground inside a hedge round a block is a
 * plot of kind `'garden'` in `plots`, or two when a hedge cuts it. It reserves nothing, but a hedge is no
 * ground cover, so no later step prunes it or builds over it. Throws a
 * `RangeError` at once for a bad option.
 */
export function layHedges(
  options: LayHedgesOptions = {},
): MapStep<HedgesIn, HedgesOut> {
  const settings: HedgeSettings = {
    around: options.around ?? 0.5,
    openings: options.openings ?? { min: 1, max: 2 },
    openingWidth: options.openingWidth ?? { min: 1, max: 2 },
    split: options.split ?? 0.25,
    avenues: options.avenues ?? 'behind',
    tile: options.tile ?? Tile.Tree,
  };
  assertFraction('around', settings.around);
  assertRange('openings', settings.openings, 1);
  assertRange('openingWidth', settings.openingWidth, 1);
  assertFraction('split', settings.split);
  if (!['behind', 'join'].includes(settings.avenues)) {
    throw new RangeError(
      `avenues must be one of behind, join, got ${settings.avenues}`,
    );
  }
  assertTile('tile', settings.tile);

  return step<HedgesIn, HedgesOut>(
    'layHedges',
    { needs: ['blocks'], adds: ['hedges', 'plots'] },
    (state, { random }) => {
      const { width, height } = state.grid;
      const hedged = new Uint8Array(width * height);
      const hedges = [...(state.hedges ?? [])];
      const plots = [...(state.plots ?? [])];
      for (const block of state.blocks) {
        const hedge = hedgeBlock(
          state,
          random,
          block,
          settings,
          hedged,
          state.avenues,
        );
        if (hedge) {
          hedges.push(hedge);
          if (hedge.around) {
            plots.push(
              ...hedge.sections.map((section) => ({
                kind: 'garden',
                area: { ...section },
              })),
            );
          }
        }
      }
      return { hedges, plots };
    },
  );
}
