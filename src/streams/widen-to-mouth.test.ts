import { describe, expect, it } from 'vitest';
import { widenToMouth } from './widen-to-mouth';

describe('widenToMouth', () => {
  it('widens evenly over the last tiles, up to the width at the mouth', () => {
    // given
    const [count, width, length, mouth] = [8, 2, 4, 10] as const;

    // when
    const widths = widenToMouth(count, width, length, mouth);

    // then
    expect(widths).toEqual([2, 2, 2, 2, 4, 6, 8, 10]);
  });

  it('widens a short stream from its first tile on', () => {
    // given
    const [count, width, length, mouth] = [3, 2, 40, 6] as const;

    // when
    const widths = widenToMouth(count, width, length, mouth);

    // then
    expect(widths).toEqual([2, 4, 6]);
  });

  it('gives a stream of a single tile the width of its mouth', () => {
    // given
    const count = 1;

    // when
    const widths = widenToMouth(count, 2, 10, 8);

    // then
    expect(widths).toEqual([8]);
  });
});
