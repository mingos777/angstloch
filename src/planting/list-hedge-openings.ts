import type { Area } from '../core/area';
import type { Hedge } from './hedge';

/** Every opening of the hedges: those round the blocks and those across them. */
export function listHedgeOpenings(hedges: readonly Hedge[] = []): Area[] {
  return hedges.flatMap(({ openings, splitOpening }) =>
    splitOpening ? [...openings, splitOpening] : openings,
  );
}
