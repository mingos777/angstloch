import { describe, expect, it } from 'vitest';
import { joinCutOffGround } from './join-cut-off-ground';
import { labelGround } from './label-ground';
import { testMasks } from '../test-helpers/test-masks';

/** Joins the ground of the map and returns its masks after. */
function join(...rows: string[]) {
  const masks = testMasks(...rows);
  joinCutOffGround(masks.ground, masks.rock, masks.width, masks.height);
  const open = masks.ground.map((byte, at) =>
    byte && !masks.rock[at] ? 1 : 0,
  );
  return {
    rock: [...masks.rock],
    pieces: Math.max(...labelGround(open, masks.width, masks.height)),
  };
}

const rockCount = (rock: number[]) => rock.filter((byte) => byte === 1).length;

describe('joinCutOffGround', () => {
  it('clears no rock where nothing is cut off', () => {
    // given
    const rows = ['.....', '.##..', '.....'];

    // when
    const { rock } = join(...rows);

    // then
    expect(rockCount(rock)).toBe(2);
  });

  it('clears one tile of a wall of rock across the map', () => {
    // given
    const rows = ['..#..', '..#..', '..#..'];

    // when
    const { rock, pieces } = join(...rows);

    // then
    expect(pieces).toBe(1);
    expect(rockCount(rock)).toBe(2);
  });

  it('clears a way through a wall two tiles thick', () => {
    // given
    const rows = ['..##..', '..##..', '..##..'];

    // when
    const { rock, pieces } = join(...rows);

    // then
    expect(pieces).toBe(1);
    expect(rockCount(rock)).toBe(4);
  });

  it('joins a pocket that rock and deep water close in', () => {
    // given
    const rows = ['~~~~~', '~.#..', '~##..', '~....'];

    // when
    const { pieces } = join(...rows);

    // then
    expect(pieces).toBe(1);
  });

  it('leaves the ground apart that was apart before the rock', () => {
    // given
    const rows = ['..~..', '..~#.', '..~..'];

    // when
    const { rock, pieces } = join(...rows);

    // then
    expect(pieces).toBe(2);
    expect(rockCount(rock)).toBe(1);
  });

  it('joins a wall of rock that only touches at the corners', () => {
    // given
    const rows = ['#....', '.#...', '..#..', '...#.', '....#'];

    // when
    const { pieces } = join(...rows);

    // then
    expect(pieces).toBe(1);
  });
});
