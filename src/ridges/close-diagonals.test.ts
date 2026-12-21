import { describe, expect, it } from 'vitest';
import { testMasks } from '../test-helpers/test-masks';
import { closeDiagonals } from './close-diagonals';

describe('closeDiagonals', () => {
  it('fills the open corner nearer the crest', () => {
    // given
    const { rock, eligible, width, height } = testMasks('#.', '.#');
    const level = Float32Array.from([0, 0.5, 0.1, 0]);

    // when
    closeDiagonals(rock, new Uint8Array(4), eligible, level, width, height);

    // then
    expect([...rock]).toEqual([1, 0, 1, 1]);
  });

  it('fills the only corner that may hold rock', () => {
    // given
    const { rock, eligible, width, height } = testMasks('#.', 'x#');

    // when
    closeDiagonals(
      rock,
      new Uint8Array(4),
      eligible,
      new Float32Array(4),
      width,
      height,
    );

    // then
    expect([...rock]).toEqual([1, 1, 0, 1]);
  });

  it('clears the rock farther from the crest where no corner may hold rock', () => {
    // given
    const { rock, eligible, width, height } = testMasks('#x', 'x#');
    const level = Float32Array.from([0.05, 0, 0, 0.1]);

    // when
    closeDiagonals(rock, new Uint8Array(4), eligible, level, width, height);

    // then
    expect([...rock]).toEqual([1, 0, 0, 0]);
  });

  it('closes a corner between rock and a wall that was there', () => {
    // given
    const { rock, eligible, width, height } = testMasks('#.', '..');
    const fixed = Uint8Array.from([0, 0, 0, 1]);

    // when
    closeDiagonals(rock, fixed, eligible, new Float32Array(4), width, height);

    // then
    expect(rock[1] === 1 || rock[2] === 1).toBe(true);
  });

  it('closes a long diagonal into a staircase', () => {
    // given
    const { rock, eligible, width, height } = testMasks(
      '#...',
      '.#..',
      '..#.',
      '...#',
    );

    // when
    closeDiagonals(
      rock,
      new Uint8Array(16),
      eligible,
      new Float32Array(16),
      width,
      height,
    );

    // then
    expect(rock.filter((byte) => byte === 1)).toHaveLength(7);
  });
});
