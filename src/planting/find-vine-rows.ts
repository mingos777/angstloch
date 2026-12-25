import type { Area } from '../core/area';
import type { Point } from '../core/point';

/** The settings of `findVineRows`. */
export interface VineRowSettings {
  /** The direction of the rows in degrees, clockwise from east. */
  angle: number;
  /** The wave of the rows, unless they are straight: how far they turn away from the `angle` either way, in degrees, and where in the wave the field starts, as a share of it from 0 to 1. */
  bend?: { degrees: number; phase: number };
  /** The width of the path between two rows. */
  passage: number;
  /** Whether a row gets one more tile wherever it steps sideways, so that nothing slips through the corner. */
  closed: boolean;
  /** The cross paths, if there are any: how many tiles of a row stand between two of its breaks, and how wide they are. */
  breaks?: { spacing: number; width: number };
}

/** The steepest slope of a bent line. */
const STEEPEST = 1 - 1e-6;

/**
 * The solid rows of a vineyard that fill an area, each its tiles in order.
 *
 * One line is drawn, a tile in every column, and every other row is a copy of
 * it shifted down by a fixed number of tiles, so rows never meet. When they are
 * steeper than 45 degrees, columns and lines change places. With a `bend` the
 * line follows one slow wave over the field, held within 45 degrees of the
 * axis it runs along, so that it never steps by more than a tile. A line that steps
 * sideways touches itself only at a corner there, unless the corner is
 * `closed` by one more tile. The path beside it would run through a corner as
 * well, so the rows stand as far apart as it takes for any two neighboring
 * columns of a path to share `passage` tiles, and it can be walked without a
 * diagonal step.
 *
 * `breaks` leaves tiles out of every row, those of one row in line with those of
 * the next, straight across the `angle`, so that they make a path. Bent rows
 * have theirs at the same places as straight ones: a path that kept to a right
 * angle with each row would run into its neighbor over a deep field. Each goes
 * through all of the row, closed corners included.
 */
export function findVineRows(
  { x, y, width, height }: Area,
  { angle, bend, passage, closed, breaks }: VineRowSettings,
): Point[][] {
  const radians = (angle * Math.PI) / 180;
  const [across, down] = [Math.cos(radians), Math.sin(radians)];
  // compared with some slack, so that 45 and 135 degrees are not told apart
  const steep = Math.abs(down) > Math.abs(across) + 1e-9;
  const slope = steep ? across / down : down / across;
  const [length, depth] = steep ? [height, width] : [width, height];

  const middle = Math.floor(length / 2);
  const bent = bendLine(length, slope, bend);
  const line = bent.map((off, along) =>
    Math.round(slope * (along - middle) + off - (bent[middle] ?? 0)),
  );
  // the tiles of the line in each column: on to where it steps next, when closed
  const columns = line.map((step, along) => {
    const next = line[along + 1] ?? step;
    return closed && next !== step ? [step, next] : [step];
  });
  const [least, most] = [Math.min(...line), Math.max(...line)];
  // the most tiles that the line takes up in two neighboring columns
  const thickness = Math.max(
    ...columns.map((steps, along) => {
      const both = [...steps, ...(columns[along + 1] ?? [])];
      return Math.max(...both) - Math.min(...both) + 1;
    }),
  );
  const pitch = passage + thickness;
  const inset = Math.floor(((depth - 1) % pitch) / 2);

  const isBreak = createBreakCheck(length, breaks);
  const rows: Point[][] = [];
  const first = Math.floor(-(most + inset) / pitch);
  for (let row = first; inset + row * pitch + least < depth; ++row) {
    const start = inset + row * pitch;
    // how far along a line straight across the rows has moved, from the middle of the field to this row
    const shift = Math.round(
      (-slope * (start - (depth - 1) / 2)) / (1 + slope ** 2),
    );
    const tiles = columns.flatMap((steps, along) =>
      isBreak(along - shift)
        ? []
        : steps
            .map((step) => step + start)
            .filter((off) => off >= 0 && off < depth)
            .map((off) =>
              steep
                ? { x: x + off, y: y + along }
                : { x: x + along, y: y + off },
            ),
    );
    if (tiles.length > 0) {
      rows.push(tiles);
    }
  }
  return rows;
}

/** How far each column of a bent line lies from the straight line with the same slope, both starting at the first column. */
function bendLine(
  length: number,
  slope: number,
  bend: VineRowSettings['bend'],
): number[] {
  if (!bend) {
    return Array.from({ length }, () => 0);
  }
  const heading = Math.atan(slope);
  const turn = (bend.degrees * Math.PI) / 180;
  let off = 0;
  return Array.from({ length }, (_, along) => {
    const here = off;
    const wave = Math.sin(2 * Math.PI * (along / length + bend.phase));
    const bentSlope = Math.tan(heading + turn * wave);
    // a hair less than 45 degrees, so that rounding never makes a step of 2 tiles
    off += Math.max(-STEEPEST, Math.min(STEEPEST, bentSlope)) - slope;
    return here;
  });
}

/**
 * Makes the check whether a column of the row through the middle of a field lies
 * in a break. As few breaks as leave no stretch longer than the spacing stand in
 * the middle of the `length` of the field, and the pattern goes on past its
 * ends, for the rows of a slanted field that it is moved along.
 */
function createBreakCheck(
  length: number,
  breaks: VineRowSettings['breaks'],
): (along: number) => boolean {
  if (!breaks || length <= breaks.spacing) {
    return () => false;
  }
  const { spacing, width } = breaks;
  const period = spacing + width;
  const count = Math.ceil((length - spacing) / period);
  const first = Math.floor((length - (count * period - spacing)) / 2);
  return (along) => (((along - first) % period) + period) % period < width;
}
