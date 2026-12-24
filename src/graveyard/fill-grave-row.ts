import type { Random } from '../core/random';
import type { GraveRow } from './grave-row';

/** The settings of `fillGraveRow`: see `PlaceGravesOptions`. */
export interface FillSettings {
  family: number;
  irregularity: number;
  fill: number;
}

/**
 * Puts graves on the places of a row, on tiles that are open only, and returns
 * them with the places left empty.
 *
 * By the chance `family` a grave starts a run of 2 or 3 on tiles that touch,
 * and the next one is on the first place that keeps a tile clear of it. By the
 * chance `irregularity` one that starts none stands a tile further on or back
 * along the row, where that tile is open and has no grave.
 */
export function fillGraveRow(
  row: GraveRow,
  random: Random,
  settings: FillSettings,
  isOpen: (tile: number) => boolean,
): { graves: number[]; empty: number[] } {
  const { tiles, places, from, to } = row;
  const graves = new Set<number>();
  const empty: number[] = [];
  /** Whether a grave may stand on the tile at an index of the row. */
  const canTake = (index: number) => {
    const at = tiles[index];
    return (
      at !== undefined &&
      index >= from &&
      index < to &&
      !graves.has(at) &&
      isOpen(at)
    );
  };
  const put = (index: number) => {
    const at = tiles[index] ?? 0;
    if (random() < settings.fill) {
      graves.add(at);
    } else {
      empty.push(at);
    }
  };

  /** The end of the last family plot. */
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
    graves: [...graves],
    empty: empty.filter((at) => !graves.has(at)),
  };
}
