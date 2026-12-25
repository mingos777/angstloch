import { describe, expect, it } from 'vitest';
import { cutAtBlocked } from './cut-at-blocked';

/** Cuts a road along the middle row of a map of 3 rows, where `#` is blocked. */
function cut(row: string, origin: number, y = 1, width = 2) {
  const mapWidth = row.length;
  const blocked = Uint8Array.from(row.repeat(3), (tile) =>
    tile === '#' ? 1 : 0,
  );
  const points = Array.from({ length: mapWidth }, (_, x) => ({ x, y }));
  const result = cutAtBlocked(
    { mapWidth, mapHeight: 3, blocked },
    points,
    { x: origin, y },
    width,
  );
  return [result.beyondStart, result.points, result.beyondEnd].map((tiles) =>
    tiles.map(({ x }) => x),
  );
}

describe('cutAtBlocked', () => {
  it('leaves a road alone that meets nothing', () => {
    // when
    const [, points] = cut('......', 3);

    // then
    expect(points).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('keeps the stretch through the origin and what lies past its ends', () => {
    // when
    const parts = cut('..###...####.', 6);

    // then
    expect(parts).toEqual([
      [4, 3],
      [5, 6, 7],
      [8, 9],
    ]);
  });

  it('does not go on to the other side of what blocks the road', () => {
    // when
    const [, , beyond] = cut('.....#....', 2, 1, 4);

    // then
    expect(beyond).toEqual([5]);
  });

  it('keeps the stretch nearest to an origin that is blocked', () => {
    // when
    const [, points] = cut('...####..', 5);

    // then
    expect(points).toEqual([7, 8]);
  });

  it('moves a cut end back off the border, but for a last tile', () => {
    // when
    const [, points] = cut('......##', 3, 0);

    // then
    expect(points).toEqual([0]);
  });

  it('leaves nothing of a road that is blocked all along', () => {
    // when
    const parts = cut('######', 2);

    // then
    expect(parts).toEqual([[], [], []]);
  });
});
