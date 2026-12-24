import type { Area } from '../core/area';
import type { Point } from '../core/point';
import type { Random } from '../core/random';
import type { GraveRow } from './grave-row';

/** The settings of `findBlockRows`: see `PlaceGravesOptions`. */
export interface BlockRowSettings {
  gap: number;
  passage: number;
  double: number;
  unfinished: number;
}

/** The least and the most of a block that an empty end takes, as fractions of its length. */
const EMPTY_END = { min: 0.25, max: 0.5 };

/**
 * The rows of the straight grid of graves of a block, on a map `width` tiles
 * wide. The rows run along its longer side, with their places in line, and the
 * grid stands in the middle of the ground it has: the block without the lines
 * along its sides where no tile `isOpen`, such as those beside a wall.
 */
export function findBlockRows(
  block: Area,
  width: number,
  random: Random,
  settings: BlockRowSettings,
  isOpen: (tile: Point) => boolean,
): GraveRow[] {
  const { gap, passage } = settings;
  const pair = random() < settings.double ? 2 : 1;
  const unfinished = random() < settings.unfinished;
  const share = EMPTY_END.min + random() * (EMPTY_END.max - EMPTY_END.min);
  const atStart = random() < 0.5;

  const { x, y, width: across, height: down } = trim(block, isOpen);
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

  const rows: GraveRow[] = [];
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

/** The area without the lines along its sides where no tile is open. */
function trim(area: Area, isOpen: (tile: Point) => boolean): Area {
  let [left, top] = [area.x, area.y];
  let [right, bottom] = [area.x + area.width, area.y + area.height];
  const isShut = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y < y1; ++y) {
      for (let x = x0; x < x1; ++x) {
        if (isOpen({ x, y })) {
          return false;
        }
      }
    }
    return true;
  };
  while (top < bottom && isShut(left, top, right, top + 1)) {
    ++top;
  }
  while (top < bottom && isShut(left, bottom - 1, right, bottom)) {
    --bottom;
  }
  while (left < right && isShut(left, top, left + 1, bottom)) {
    ++left;
  }
  while (left < right && isShut(right - 1, top, right, bottom)) {
    --right;
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}
