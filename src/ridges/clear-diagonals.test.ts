import { describe, expect, it } from 'vitest';
import { testMasks } from '../test-helpers/test-masks';
import { clearDiagonals } from './clear-diagonals';

describe('clearDiagonals', () => {
  it('clears the rock of a corner contact farther from the crest', () => {
    // given
    const { rock, width, height } = testMasks('#.', '.#');
    const level = Float32Array.from([0.2, 0, 0, 0.1]);

    // when
    clearDiagonals(rock, new Uint8Array(4), level, width, height);

    // then
    expect([...rock]).toEqual([0, 0, 0, 1]);
  });

  it('clears the rock that touches a wall that was there at a corner', () => {
    // given
    const { rock, width, height } = testMasks('#.', '..');
    const fixed = Uint8Array.from([0, 0, 0, 1]);

    // when
    clearDiagonals(rock, fixed, new Float32Array(4), width, height);

    // then
    expect([...rock]).toEqual([0, 0, 0, 0]);
  });

  it('leaves rock that touches along an edge', () => {
    // given
    const { rock, width, height } = testMasks('##', '.#');

    // when
    clearDiagonals(rock, new Uint8Array(4), new Float32Array(4), width, height);

    // then
    expect([...rock]).toEqual([1, 1, 0, 1]);
  });
});
