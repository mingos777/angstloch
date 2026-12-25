import { describe, expect, it } from 'vitest';
import { keepLargestPiece } from './keep-largest-piece';

describe('keepLargestPiece', () => {
  it('flips every piece but the largest', () => {
    // given
    const mask = Uint8Array.from([1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0]);

    // when
    keepLargestPiece(mask, 4, 3, 1);

    // then
    expect([...mask]).toEqual([0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 0]);
  });

  it('does not join tiles that touch at a corner alone', () => {
    // given
    const mask = Uint8Array.from([1, 0, 0, 1]);

    // when
    keepLargestPiece(mask, 2, 2, 1);

    // then
    expect([...mask]).toEqual([1, 0, 0, 0]);
  });
});
