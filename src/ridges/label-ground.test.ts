import { describe, expect, it } from 'vitest';
import { labelGround } from './label-ground';
import { testMasks } from '../test-helpers/test-masks';

describe('labelGround', () => {
  it('labels the pieces of ground joined along edges', () => {
    // given
    const { ground, width, height } = testMasks('..~..', '..~..');

    // when
    const label = labelGround(ground, width, height);

    // then
    expect([...label]).toEqual([1, 1, 0, 2, 2, 1, 1, 0, 2, 2]);
  });

  it('does not join tiles that touch only at a corner', () => {
    // given
    const { ground, width, height } = testMasks('.~', '~.');

    // when
    const label = labelGround(ground, width, height);

    // then
    expect([...label]).toEqual([1, 0, 0, 2]);
  });

  it('does not join the end of a row to the start of the next', () => {
    // given
    const { ground, width, height } = testMasks('~.', '.~');

    // when
    const label = labelGround(ground, width, height);

    // then
    expect([...label]).toEqual([0, 1, 2, 0]);
  });
});
