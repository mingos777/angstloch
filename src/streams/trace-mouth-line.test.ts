import { describe, expect, it } from 'vitest';
import type { Point } from '../core/point';
import { traceMouthLine } from './trace-mouth-line';

const WIDTH = 30;
const DEEP_ROW = 4;

/** A sea over the top 12 rows of a map of 30 by 20, land right of column `right`. */
const seaUpTo = (right = WIDTH) =>
  Uint8Array.from({ length: WIDTH * 20 }, (_, at) =>
    at < WIDTH * 12 && at % WIDTH < right ? 1 : 0,
  );
/** Deep in its top rows, down to `DEEP_ROW`. */
const isDeep = (at: number) => at < WIDTH * (DEEP_ROW + 1);

/** A stream that comes to the coast at 10, 11 aslant, up and to the right, or straight up. */
const aslant: Point[] = Array.from({ length: 9 }, (_, i) => ({
  x: 6 + Math.ceil(i / 2),
  y: 15 - Math.floor(i / 2),
}));
const upright: Point[] = Array.from({ length: 9 }, (_, i) => ({
  x: 10,
  y: 19 - i,
}));

describe('traceMouthLine', () => {
  it('goes straight on where the stream runs at the deep sea', () => {
    // when
    const line = traceMouthLine(upright, seaUpTo(), WIDTH, isDeep);

    // then
    expect(line).toEqual(
      Array.from({ length: 8 }, (_, i) => ({ x: 10, y: 11 - i })),
    );
  });

  it('leaves the way the stream runs and comes to the deep sea at a right angle', () => {
    // when
    const line = traceMouthLine(aslant, seaUpTo(), WIDTH, isDeep);

    // then
    const [start, end] = [line[0] as Point, line.at(-1) as Point];
    expect(start).toEqual(aslant.at(-1));
    expect(end.y).toBe(DEEP_ROW);
    // on to the right first, and hardly any more at the end
    expect((line[4]?.x ?? 0) - start.x).toBeGreaterThanOrEqual(2);
    expect(end.x - (line.at(-5)?.x ?? 0)).toBeLessThanOrEqual(1);
  });

  it('takes steps along edges only', () => {
    // when
    const line = traceMouthLine(aslant, seaUpTo(), WIDTH, isDeep);

    // then
    line.slice(1).forEach(({ x, y }, index) => {
      const before = line[index] as Point;
      expect(Math.abs(x - before.x) + Math.abs(y - before.y)).toBe(1);
    });
  });

  it('bends tighter, or not at all, where the curve would run into land', () => {
    // given
    const sea = seaUpTo(11);

    // when
    const line = traceMouthLine(aslant, sea, WIDTH, isDeep);

    // then
    expect(line.at(-1)?.y).toBe(DEEP_ROW);
    expect(line.every(({ x, y }) => sea[y * WIDTH + x] === 1)).toBe(true);
  });

  it('is empty where the sea has no deep water', () => {
    // when
    const line = traceMouthLine(aslant, seaUpTo(), WIDTH, () => false);

    // then
    expect(line).toEqual([]);
  });
});
