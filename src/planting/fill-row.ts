import type { Random } from '../core/random';
import type { SpotRow } from './spot-row';

/** The settings of `fillRow`, each a chance from 0 to 1. */
export interface FillSettings {
  /** That a place starts a run of 2 or 3 that touch. */
  family: number;
  /** That what stands on a place stands a tile off it, along the row. */
  irregularity: number;
  /** That a place is filled. */
  fill: number;
}

/**
 * Fills the places of a row, with graves or trees, on tiles that are open only,
 * and returns the tiles filled with the places left empty.
 *
 * By the chance `family` a place starts a run of 2 or 3 on tiles that touch,
 * and the next one is on the first place that keeps a tile clear of it. By the
 * chance `irregularity` one that starts none is filled a tile further on or
 * back along the row, where that tile is open and not filled yet.
 */
export function fillRow(
  row: SpotRow,
  random: Random,
  settings: FillSettings,
  isOpen: (tile: number) => boolean,
): { filled: number[]; empty: number[] } {
  const { tiles, places, from, to } = row;
  const filled = new Set<number>();
  const empty: number[] = [];
  /** Whether the tile at an index of the row can be filled. */
  const canTake = (index: number) => {
    const at = tiles[index];
    return (
      at !== undefined &&
      index >= from &&
      index < to &&
      !filled.has(at) &&
      isOpen(at)
    );
  };
  const put = (index: number) => {
    const at = tiles[index] ?? 0;
    if (random() < settings.fill) {
      filled.add(at);
    } else {
      empty.push(at);
    }
  };

  /** The end of the last run. */
  let last = -2;
  tiles.forEach((at, index) => {
    if (!places[index] || index - last < 2 || !isOpen(at)) {
      return;
    }
    if (index < from || index >= to) {
      empty.push(at);
      return;
    }
    if (!canTake(index)) {
      return;
    }
    if (random() < settings.family) {
      const size = random() < 0.5 ? 2 : 3;
      for (last = index; last < index + size && canTake(last); ++last) {
        put(last);
      }
      --last;
      return;
    }
    const moved =
      random() < settings.irregularity
        ? index + (random() < 0.5 ? -1 : 1)
        : index;
    put(canTake(moved) ? moved : index);
  });
  return {
    filled: [...filled],
    empty: empty.filter((at) => !filled.has(at)),
  };
}
