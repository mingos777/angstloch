import { describe, expect, it } from 'vitest';
import { findGroundPockets } from './find-ground-pockets';
import { labelGround } from './label-ground';
import { testMasks } from '../test-helpers/test-masks';

describe('findGroundPockets', () => {
  it('finds no pockets where the rock splits nothing', () => {
    // given
    const { ground, rock, width, height } = testMasks('.....', '.##..');
    const before = labelGround(ground, width, height);

    // when
    const pockets = findGroundPockets(before, ground, rock, width, height);

    // then
    expect(pockets).toEqual([]);
  });

  it('finds the pockets of a piece the rock splits, marking the largest', () => {
    // given
    const { ground, rock, width, height } = testMasks('.#...', '.#...');
    const before = labelGround(ground, width, height);

    // when
    const pockets = findGroundPockets(before, ground, rock, width, height);

    // then
    expect(pockets).toEqual([
      { piece: 1, tiles: [0, 5], largest: false },
      { piece: 1, tiles: [2, 3, 4, 7, 8, 9], largest: true },
    ]);
  });

  it('finds no pockets where the ground was apart before the rock', () => {
    // given
    const { ground, rock, width, height } = testMasks('.~...', '.~.#.');
    const before = labelGround(ground, width, height);

    // when
    const pockets = findGroundPockets(before, ground, rock, width, height);

    // then
    expect(pockets).toEqual([]);
  });
});
