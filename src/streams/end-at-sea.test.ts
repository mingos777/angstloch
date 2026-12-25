import { describe, expect, it } from 'vitest';
import type { Point } from '../core/point';
import { endAtSea } from './end-at-sea';

const WIDTH = 30;

/** The sea over the top `depth` rows of a map 30 wide and 12 high, and more of it from column `right` on. */
function seaAlongTop(depth: number, right = WIDTH): Uint8Array {
  return Uint8Array.from({ length: WIDTH * 12 }, (_, at) =>
    Math.floor(at / WIDTH) < depth || at % WIDTH >= right ? 1 : 0,
  );
}

const isIn = (sea: Uint8Array) => (tile: Point | undefined) =>
  tile !== undefined && sea[tile.y * WIDTH + tile.x] === 1;

const row = (from: number, to: number, y: number): Point[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y }));
const column = (x: number, from: number, to: number): Point[] =>
  Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => ({
    x,
    y: from + Math.sign(to - from) * i,
  }));

/** Comes up to row 4 at column 10, runs along it to column 14, and goes back down. */
const PASSING = [
  ...column(10, 11, 5),
  ...row(10, 14, 4),
  ...column(14, 5, 8),
  ...row(15, 29, 8),
];

describe('endAtSea', () => {
  it('leaves a stream as it is that runs straight into the sea', () => {
    // given
    const sea = seaAlongTop(3);

    // when
    const points = endAtSea(column(10, 11, 0), sea, WIDTH, 5);

    // then
    expect(points).toEqual(column(10, 11, 2));
  });

  it('ends a stream whose water touches the sea and that would run on to more of it', () => {
    // given
    const sea = seaAlongTop(3, 25);

    // when
    const points = endAtSea(PASSING, sea, WIDTH, 5) ?? [];

    // then
    expect(points.at(-1)).toEqual({ x: 10, y: 2 });
    expect(points.filter(isIn(sea))).toHaveLength(1);
  });

  it('ends a stream whose water touches the sea and that would leave it for good', () => {
    // given
    const sea = seaAlongTop(3);

    // when
    const points = endAtSea(PASSING, sea, WIDTH, 5);

    // then
    expect(points?.at(-1)).toEqual({ x: 10, y: 2 });
  });

  it('ends a stream that runs along the sea before it meets it', () => {
    // given
    const sea = seaAlongTop(3, 25);
    const along = [...column(4, 11, 5), ...row(4, 29, 4)];

    // when
    const points = endAtSea(along, sea, WIDTH, 5);

    // then
    expect(points?.at(-1)).toEqual({ x: 4, y: 2 });
  });

  it('bends a stream that comes aslant to the coast, on the way it runs', () => {
    // given
    const sea = seaAlongTop(3);
    // two tiles to the right for each one up, then level along the coast
    const slanted = [
      ...Array.from({ length: 5 }, (_, i) => [
        { x: 2 * i, y: 10 - i },
        { x: 2 * i + 1, y: 10 - i },
      ]).flat(),
      ...row(10, 29, 5),
    ];

    // when
    const points = endAtSea(slanted, sea, WIDTH, 5) ?? [];

    // then
    const met = points.findIndex(({ y }) => y === 6);
    const [near, end] = [points[met] as Point, points.at(-1) as Point];
    expect(end.y).toBe(2);
    // further on than straight up from where it came near the sea
    expect(end.x).toBeGreaterThanOrEqual(near.x + 2);
  });

  it('lets a narrow stream pass where a wide one meets the sea', () => {
    // given
    const sea = seaAlongTop(1);

    // when
    const [narrow, wide] = [1, 5].map((width) =>
      endAtSea(PASSING, sea, WIDTH, width),
    );

    // then
    expect(narrow).toBeUndefined();
    expect(wide?.at(-1)).toEqual({ x: 10, y: 0 });
  });

  it('lets a stream that starts beside the sea leave it', () => {
    // given
    const sea = seaAlongTop(3);

    // when
    const points = endAtSea(column(10, 3, 11), sea, WIDTH, 5);

    // then
    expect(points).toBeUndefined();
  });
});
