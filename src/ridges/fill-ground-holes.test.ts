import { describe, expect, it } from 'vitest';
import { fillGroundHoles } from './fill-ground-holes';
import { findGroundPockets } from './find-ground-pockets';
import { labelGround } from './label-ground';
import { testMasks } from '../test-helpers/test-masks';

/** Fills the holes of the map and returns its rock. */
function fill(minLength: number, ...rows: string[]): number[] {
  const { ground, rock, eligible, width, height } = testMasks(...rows);
  const before = labelGround(ground, width, height);
  fillGroundHoles(
    findGroundPockets(before, ground, rock, width, height),
    rock,
    eligible,
    minLength,
  );
  return [...rock];
}

describe('fillGroundHoles', () => {
  it('fills a hole smaller than minLength', () => {
    // given
    const rows = ['###..', '#.#..', '###..'];

    // when
    const rock = fill(2, ...rows);

    // then
    expect(rock[6]).toBe(1);
  });

  it('leaves a hole of minLength tiles open', () => {
    // given
    const rows = ['####.', '#..#.', '####.'];

    // when
    const rock = fill(2, ...rows);

    // then
    expect([rock[6], rock[7]]).toEqual([0, 0]);
  });

  it('leaves a hole open with a tile that may hold no rock', () => {
    // given
    const rows = ['###..', '#x#..', '###..'];

    // when
    const rock = fill(2, ...rows);

    // then
    expect(rock[6]).toBe(0);
  });

  it('never fills the largest pocket of a piece', () => {
    // given
    const rows = ['.#.'];

    // when
    const rock = fill(5, ...rows);

    // then
    expect(rock.filter((byte) => byte === 1)).toHaveLength(2);
  });
});
