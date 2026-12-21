import { describe, expect, it } from 'vitest';
import { assertNoiseLevel } from './assert-noise-level';

describe('assertNoiseLevel', () => {
  it.each([-1, 0, 1])('accepts %s', (value) => {
    // given
    const check = () => {
      assertNoiseLevel('level', value);
    };

    // when / then
    expect(check).not.toThrow();
  });

  it.each([-1.1, 1.1, Number.NaN])('throws a RangeError for %s', (value) => {
    // given
    const check = () => {
      assertNoiseLevel('level', value);
    };

    // when / then
    expect(check).toThrow(RangeError);
  });
});
