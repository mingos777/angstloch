import { describe, expect, it } from 'vitest';
import { runToSea } from './run-to-sea';

/** A stream along a map of one row, 8 tiles wide. */
const LINE = Array.from({ length: 8 }, (_, x) => ({ x, y: 0 }));

function run(row: string, origin: number): number[] {
  const sea = Uint8Array.from(row, (tile) => (tile === '~' ? 1 : 0));
  return runToSea(LINE, { x: origin, y: 0 }, sea, 8, 1).map(({ x }) => x);
}

describe('runToSea', () => {
  it.each([
    ['ends at the first tile of the sea downstream', '.....~~~', 2],
    ['does not run on across the sea to more land', '.....~..', 2],
  ])('%s', (_, row, origin) => {
    // when
    const points = run(row, origin);

    // then
    expect(points).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('turns a stream round that would come out of the sea', () => {
    // when
    const points = run('~~~.....', 5);

    // then
    expect(points).toEqual([7, 6, 5, 4, 3, 2]);
  });

  it('rises at the origin between two seas', () => {
    // when
    const points = run('~~....~~', 3);

    // then
    expect(points).toEqual([3, 4, 5, 6]);
  });

  it('leaves a stream alone that never meets the sea', () => {
    // when
    const points = run('........', 3);

    // then
    expect(points).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });
});
