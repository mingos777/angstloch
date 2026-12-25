import { describe, expect, it } from 'vitest';
import type { Area } from '../core/area';
import type { Point } from '../core/point';
import { findVineRows } from './find-vine-rows';

const FIELD: Area = { x: 3, y: 2, width: 31, height: 17 };
const ANGLES = Array.from({ length: 37 }, (_, i) => i * 5);
/** Straight rows, and gently and strongly bent ones. */
const BENDS = [
  undefined,
  { degrees: 8, phase: 0.1 },
  { degrees: 30, phase: 0 },
  { degrees: 30, phase: 0.6 },
];

/** The rows drawn over their field, `V` for a vine and `.` for the rest. */
function draw(rows: Point[][], { x, y, width, height }: Area): string[] {
  const lines = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => '.'),
  );
  for (const tile of rows.flat()) {
    const line = lines[tile.y - y];
    if (line) {
      line[tile.x - x] = 'V';
    }
  }
  return lines.map((line) => line.join(''));
}

describe('findVineRows', () => {
  it('lays straight rows with a path between them, in the middle of the field', () => {
    // given
    const area = { x: 1, y: 1, width: 6, height: 6 };

    // when
    const rows = findVineRows(area, { angle: 0, passage: 2, closed: true });

    // then
    expect(draw(rows, area)).toEqual([
      '......',
      'VVVVVV',
      '......',
      '......',
      'VVVVVV',
      '......',
    ]);
  });

  it('runs them down the field at 90 degrees', () => {
    // given
    const area = { x: 0, y: 0, width: 5, height: 3 };

    // when
    const rows = findVineRows(area, { angle: 90, passage: 1, closed: true });

    // then
    expect(draw(rows, area)).toEqual(['V.V.V', 'V.V.V', 'V.V.V']);
  });

  it('turns clockwise, and stands slanted rows a tile further apart', () => {
    // given
    const area = { x: 0, y: 0, width: 6, height: 4 };

    // when
    const [down, up] = [45, 135].map((angle) =>
      draw(findVineRows(area, { angle, passage: 1, closed: false }), area),
    );

    // then
    expect(down).toEqual(['V..V..', '.V..V.', '..V..V', 'V..V..']);
    expect(up).toEqual(['V..V..', '..V..V', '.V..V.', 'V..V..']);
  });

  it('makes the same rows half a turn on', () => {
    // when
    const [one, other] = [20, 200].map((angle) =>
      findVineRows(FIELD, { angle, passage: 1, closed: true }),
    );

    // then
    expect(other).toEqual(one);
  });

  it.each(ANGLES)(
    'keeps to the field, each tile once, at %i degrees',
    (angle) => {
      // when
      const tiles = findVineRows(FIELD, {
        angle,
        passage: 1,
        closed: true,
      }).flat();

      // then
      expect(tiles.length).toBeGreaterThan(0);
      expect(new Set(tiles.map(({ x, y }) => [x, y].join())).size).toBe(
        tiles.length,
      );
      expect(
        tiles.every(({ x, y }) => x >= 3 && x < 3 + 31 && y >= 2 && y < 2 + 17),
      ).toBe(true);
    },
  );

  it('puts one more tile at each step of a closed row, and its rows further apart', () => {
    // given
    const area = { x: 0, y: 0, width: 8, height: 4 };

    // when
    const rows = findVineRows(area, { angle: 45, passage: 1, closed: true });

    // then
    expect(draw(rows, area)).toEqual([
      '..VV..VV',
      'V..VV...',
      'VV..VV..',
      '.VV..VV.',
    ]);
  });

  it('stands gently slanted rows no further apart when they are closed', () => {
    // when
    const [open, closed] = [false, true].map((isClosed) =>
      findVineRows(FIELD, { angle: 15, passage: 1, closed: isClosed }),
    );

    // then
    expect(closed).toHaveLength(open?.length ?? 0);
  });

  it.each(ANGLES)(
    'makes unbroken rows that never touch at %i degrees',
    (angle) => {
      for (const [closed, bend] of BENDS.flatMap(
        (each) =>
          [
            [false, each],
            [true, each],
          ] as const,
      )) {
        // when
        const rows = findVineRows(FIELD, { angle, bend, passage: 1, closed });

        // then
        const away = (one: Point, other: Point) =>
          Math.max(Math.abs(one.x - other.x), Math.abs(one.y - other.y));
        const isOnEdge = ({ x, y }: Point) =>
          x === FIELD.x ||
          y === FIELD.y ||
          x === FIELD.x + FIELD.width - 1 ||
          y === FIELD.y + FIELD.height - 1;
        rows.forEach((row, index) => {
          row.slice(1).forEach((tile, i) => {
            const before = row[i] as Point;
            if (bend && isOnEdge(tile) && isOnEdge(before)) {
              // a bent row may leave the field and come back
              return;
            }
            expect(away(tile, before)).toBe(1);
            if (closed) {
              // edge to edge, so that nothing slips through a corner
              expect(
                Math.abs(tile.x - before.x) + Math.abs(tile.y - before.y),
              ).toBe(1);
            }
          });
          for (const other of rows.slice(index + 1)) {
            expect(
              row.every((one) => other.every((two) => away(one, two) > 1)),
            ).toBe(true);
          }
        });
      }
    },
  );

  it.each([1, 2, 3])(
    'leaves paths that can be walked without diagonal steps, with a passage of %i',
    (passage) => {
      const cases = ANGLES.flatMap((angle) =>
        BENDS.flatMap((bend) =>
          [false, true].map((closed) => ({ angle, bend, closed })),
        ),
      );
      for (const settings of cases) {
        // when
        const rows = findVineRows(FIELD, { ...settings, passage });

        // then
        const [width, height] = [FIELD.width + 2, FIELD.height + 2];
        const vines = new Set(
          rows
            .flat()
            .map(({ x, y }) => (y - FIELD.y + 1) * width + x - FIELD.x + 1),
        );
        // from a corner of the headland round the field
        const seen = new Set([0]);
        const pending = [0];
        for (let at = pending.pop(); at !== undefined; at = pending.pop()) {
          const [x, y] = [at % width, Math.floor(at / width)];
          for (const [nx, ny] of [
            [x + 1, y],
            [x - 1, y],
            [x, y + 1],
            [x, y - 1],
          ] as const) {
            const next = ny * width + nx;
            if (
              nx >= 0 &&
              ny >= 0 &&
              nx < width &&
              ny < height &&
              !vines.has(next) &&
              !seen.has(next)
            ) {
              seen.add(next);
              pending.push(next);
            }
          }
        }
        expect(seen.size).toBe(width * height - vines.size);
      }
    },
  );

  it('bends every row in the same wave', () => {
    // given
    const area = { x: 0, y: 0, width: 24, height: 40 };
    const bend = { degrees: 30, phase: 0 };

    // when
    const rows = findVineRows(area, {
      angle: 0,
      bend,
      passage: 2,
      closed: false,
    });

    // then
    // the rows that the edge of the field cuts nothing off, one tile a column
    const [one = [], next = []] = rows
      .filter((row) => row.length === 24)
      .map((row) => row.map(({ y }) => y));
    expect(next).toHaveLength(24);
    // down to the middle of the field and back up
    const lowest = Math.max(...one);
    expect(one[12]).toBe(lowest);
    expect(lowest - (one[0] ?? 0)).toBeGreaterThanOrEqual(3);
    expect(lowest - (one[23] ?? 0)).toBeGreaterThanOrEqual(3);
    // and the next row is a copy of it, further down
    expect(new Set(next.map((y, x) => y - (one[x] ?? 0))).size).toBe(1);
  });

  it('breaks bent rows at the same places as straight ones', () => {
    // given
    const area = { x: 0, y: 0, width: 24, height: 24 };
    const settings = {
      angle: 0,
      passage: 1,
      closed: true,
      breaks: { spacing: 5, width: 1 },
    };

    // when
    const [straight, bent] = [undefined, { degrees: 20, phase: 0.2 }].map(
      (bend) =>
        new Set(
          findVineRows(area, { ...settings, bend })
            .flat()
            .map(({ x }) => x),
        ),
    );

    // then
    expect(straight?.size).toBeLessThan(24);
    expect([...(bent ?? [])].sort((a, b) => a - b)).toEqual(
      [...(straight ?? [])].sort((a, b) => a - b),
    );
  });

  it('breaks every row at the same places, evenly over the field', () => {
    // given
    const area = { x: 0, y: 0, width: 9, height: 3 };
    const breaks = { spacing: 3, width: 1 };

    // when
    const rows = findVineRows(area, {
      angle: 0,
      passage: 1,
      closed: true,
      breaks,
    });

    // then
    expect(draw(rows, area)).toEqual(['VV.VVV.VV', '.........', 'VV.VVV.VV']);
  });

  it('makes breaks as wide as asked for', () => {
    // given
    const area = { x: 0, y: 0, width: 8, height: 1 };
    const breaks = { spacing: 4, width: 2 };

    // when
    const rows = findVineRows(area, {
      angle: 0,
      passage: 1,
      closed: true,
      breaks,
    });

    // then
    expect(draw(rows, area)).toEqual(['VVV..VVV']);
  });

  it.each([
    [8, 'VVVVVVVV'],
    [9, 'VVVV.VVVV'],
  ])('breaks no row that is no longer than the spacing: %i', (width, row) => {
    // given
    const area = { x: 0, y: 0, width, height: 1 };
    const breaks = { spacing: 8, width: 1 };

    // when
    const rows = findVineRows(area, {
      angle: 0,
      passage: 1,
      closed: true,
      breaks,
    });

    // then
    expect(draw(rows, area)).toEqual([row]);
  });

  it('lines the breaks up straight across slanted rows', () => {
    // given
    const area = { x: 0, y: 0, width: 24, height: 24 };
    const settings = { angle: 45, passage: 1, closed: false };
    const breaks = { spacing: 9, width: 1 };

    // when
    const [whole, broken] = [
      findVineRows(area, settings),
      findVineRows(area, { ...settings, breaks }),
    ].map((rows) => rows.flat());

    // then
    const kept = new Set(broken?.map(({ x, y }) => [x, y].join()));
    const missing = (whole ?? []).filter(
      ({ x, y }) => !kept.has([x, y].join()),
    );
    // a line at right angles to the rows has the same x + y all along, give or take the rounding
    const lines = new Set(missing.map(({ x, y }) => Math.round((x + y) / 20)));
    expect(missing.length).toBeGreaterThan(6);
    for (const line of lines) {
      const sums = missing
        .filter(({ x, y }) => Math.round((x + y) / 20) === line)
        .map(({ x, y }) => x + y);
      expect(Math.max(...sums) - Math.min(...sums)).toBeLessThanOrEqual(2);
    }
  });

  it.each(ANGLES)(
    'opens a way through every row at each break at %i degrees',
    (angle) => {
      // given
      const settings = { angle, passage: 1, closed: true };
      const breaks = { spacing: 6, width: 1 };

      // when
      const whole = findVineRows(FIELD, settings);
      const broken = findVineRows(FIELD, { ...settings, breaks });

      // then
      // a stretch between two breaks spans no more columns, or lines when steep, than the spacing
      const steep = angle > 45 && angle < 135;
      const along = ({ x, y }: Point) => (steep ? y : x);
      for (const row of broken) {
        const columns = [...new Set(row.map(along))].sort((a, b) => a - b);
        let stretch = 1;
        columns.slice(1).forEach((column, i) => {
          stretch = column === (columns[i] ?? 0) + 1 ? stretch + 1 : 1;
          expect(stretch).toBeLessThanOrEqual(6);
        });
      }
      expect(broken.flat().length).toBeLessThan(whole.flat().length);
    },
  );
});
