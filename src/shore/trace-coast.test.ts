import { describe, expect, it } from 'vitest';
import { traceCoast } from './trace-coast';

function mask(rows: string[]): Uint8Array {
  return Uint8Array.from(rows.join(''), (tile) => (tile === '~' ? 1 : 0));
}

describe('traceCoast', () => {
  it('runs down the map when the sea is on the right', () => {
    // given
    const sea = mask(['..~~', '..~~', '..~~']);

    // when
    const coast = traceCoast(sea, 4, 3);

    // then
    expect(coast).toEqual([
      { x: 2, y: 0 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
    ]);
  });

  it('goes edge to edge round a headland', () => {
    // given
    const sea = mask(['.~~~', '..~~', '.~~~']);

    // when
    const coast = traceCoast(sea, 4, 3);

    // then
    expect(coast).toEqual([
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
      { x: 1, y: 2 },
    ]);
  });

  it('goes edge to edge into and out of a bay', () => {
    // given
    const sea = mask(['..~~', '.~~~', '..~~']);

    // when
    const coast = traceCoast(sea, 4, 3);

    // then
    expect(coast).toEqual([
      { x: 2, y: 0 },
      { x: 2, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
    ]);
  });

  it('is empty without land', () => {
    // given
    const sea = mask(['~~', '~~']);

    // when
    const coast = traceCoast(sea, 2, 2);

    // then
    expect(coast).toEqual([]);
  });
});
