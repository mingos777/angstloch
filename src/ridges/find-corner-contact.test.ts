import { describe, expect, it } from 'vitest';
import { findCornerContact } from './find-corner-contact';

/** Whether a tile of a 2x2 block, drawn as one string row by row, is solid. */
const block = (cells: string) => (at: number) => cells[at] === '#';

describe('findCornerContact', () => {
  it('finds solid tiles that touch only from the top left to the bottom right', () => {
    // given
    const solid = block('#..#');

    // when
    const contact = findCornerContact(solid, 0, 2);

    // then
    expect(contact).toEqual({ pair: [0, 3], corners: [1, 2] });
  });

  it('finds solid tiles that touch only from the top right to the bottom left', () => {
    // given
    const solid = block('.##.');

    // when
    const contact = findCornerContact(solid, 0, 2);

    // then
    expect(contact).toEqual({ pair: [1, 2], corners: [0, 3] });
  });

  it.each(['##.#', '....', '##..', '#...', '####'])(
    'finds none in %s',
    (cells) => {
      // given
      const solid = block(cells);

      // when
      const contact = findCornerContact(solid, 0, 2);

      // then
      expect(contact).toBeUndefined();
    },
  );
});
