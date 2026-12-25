import type { Area } from '../core/area';
import type { Random } from '../core/random';
import { randomInt } from '../core/random-int';
import type { Range } from '../core/range';
import { shuffle } from '../core/shuffle';
import { isFree } from './is-free';
import type { MapState } from './map-state';
import type { PlaceAreaSettings } from './place-area-settings';

/** Whether two rectangles share a tile. */
function overlaps(a: Area, b: Area): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

/** Whether every tile of the box is free. */
function isOpenGround(
  state: Pick<MapState, 'grid' | 'base' | 'prunable' | 'reserved'>,
  box: Area,
): boolean {
  for (let y = box.y; y < box.y + box.height; ++y) {
    for (let x = box.x; x < box.x + box.width; ++x) {
      if (!isFree(state, x, y)) {
        return false;
      }
    }
  }
  return true;
}

/** The largest box in `area` that starts on even coordinates and has odd sizes. Its sizes are below 1 when there is none. */
function trimToLattice(area: Area): Area {
  const x = area.x + (area.x % 2);
  const y = area.y + (area.y % 2);
  const width = area.x + area.width - x;
  const height = area.y + area.height - y;
  return {
    x,
    y,
    width: width % 2 === 0 ? width - 1 : width,
    height: height % 2 === 0 ? height - 1 : height,
  };
}

/**
 * Picks the open plots of the `kinds` for a step to build in, claims them, and
 * returns their boxes, for `placeAreas`. A plot is open when no step has
 * claimed it and every tile of it is free. With a `count`, that many are picked
 * at random, or all there are when they are fewer; with a `chance`, each is
 * taken by it, and the rest stay open; without either, every plot is taken, in
 * the order they were marked. Two that overlap are never both taken.
 * On a `lattice` a box is the largest in its plot that lies on the lattice, and
 * a plot that holds none is passed over, as is one that `accepts` turns down.
 *
 * A claim puts the name of the `step` in `usedBy` of the plot and of every
 * unclaimed plot that overlaps it. It replaces `state.plots` by a new list and
 * leaves the old one alone. Plots marked later on the same ground are open.
 */
export function claimPlots(
  state: Pick<MapState, 'grid' | 'base' | 'prunable' | 'reserved' | 'plots'>,
  random: Random,
  kinds: readonly string[],
  { count, chance }: { count?: Range; chance?: number },
  { step = 'unnamed', lattice = false, accepts }: PlaceAreaSettings = {},
): Area[] {
  const { plots = [] } = state;
  const open = plots
    .filter(
      ({ kind, area, usedBy }) =>
        usedBy === undefined &&
        kinds.includes(kind) &&
        isOpenGround(state, area),
    )
    .map(({ area }) => ({
      area,
      box: lattice ? trimToLattice(area) : { ...area },
    }))
    .filter(
      ({ box }) =>
        box.width >= 1 && box.height >= 1 && (accepts?.(box) ?? true),
    );
  const wanted = count ? randomInt(random, count.min, count.max) : open.length;
  const taken: typeof open = [];
  for (const plot of count ? shuffle(random, open) : open) {
    if (taken.length >= wanted) {
      break;
    }
    if (taken.some(({ area }) => overlaps(area, plot.area))) {
      continue;
    }
    // drawn only with a chance, so that a step without one draws nothing
    if (chance === undefined || random() < chance) {
      taken.push(plot);
    }
  }
  if (taken.length > 0) {
    state.plots = plots.map((plot) =>
      plot.usedBy === undefined &&
      taken.some(({ area }) => overlaps(area, plot.area))
        ? { ...plot, usedBy: step }
        : plot,
    );
  }
  return taken.map(({ box }) => box);
}
