import type { Area } from '../core/area';
import type { Point } from '../core/point';
import type { Random } from '../core/random';
import type { SpotRow } from './spot-row';
import { trimArea } from './trim-area';

/** The settings of `findGridRows`. */
export interface GridRowSettings {
  /** How many tiles lie between two places of a row. */
  gap: number;
  /** How many tiles lie between two rows, or two pairs of rows. */
  passage: number;
  /** The chance that the rows stand in pairs that touch. */
  double: number;
  /** The chance that one end of the ground, a quarter to a half of its length, is to stay empty. */
  unfinished: number;
}

/** The least and the most of the ground that an empty end takes, as fractions of its length. */
const EMPTY_END = { min: 0.25, max: 0.5 };

/**
 * The rows of a straight grid that fills an area, for graves or trees, on a map
 * `width` tiles wide. The rows run along its longer side, with their places in
 * line, and the grid stands in the middle of the ground it has: the area
 * without the lines along its sides where no tile `isOpen`, such as those
 * beside a wall.
 */
export function findGridRows(
  area: Area,
  width: number,
  random: Random,
  settings: GridRowSettings,
  isOpen: (tile: Point) => boolean,
): SpotRow[] {
  const { gap, passage } = settings;
  const pair = random() < settings.double ? 2 : 1;
  const unfinished = random() < settings.unfinished;
  const share = EMPTY_END.min + random() * (EMPTY_END.max - EMPTY_END.min);
  const atStart = random() < 0.5;

  const { x, y, width: across, height: down } = trimArea(area, isOpen);
  const wide = across >= down;
  const [length, depth] = wide ? [across, down] : [down, across];
  if (depth === 0) {
    return [];
  }
  const step = gap + 1;
  const period = pair + passage;
  const isRow = (line: number) => line % period < pair;
  let last = depth - 1;
  while (!isRow(last)) {
    --last;
  }
  const margin = Math.floor((depth - 1 - last) / 2);
  const inset = Math.floor(((length - 1) % step) / 2);
  const empty = unfinished ? Math.round(length * share) : 0;

  const rows: SpotRow[] = [];
  for (let line = 0; line <= last; ++line) {
    if (!isRow(line)) {
      continue;
    }
    const off = margin + line;
    rows.push({
      tiles: Array.from({ length }, (_, i) =>
        wide ? (y + off) * width + x + i : (y + i) * width + x + off,
      ),
      places: Array.from(
        { length },
        (_, i) => i >= inset && (i - inset) % step === 0,
      ),
      from: atStart ? empty : 0,
      to: atStart ? length : length - empty,
    });
  }
  return rows;
}
