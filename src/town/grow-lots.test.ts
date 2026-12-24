import { describe, expect, it } from 'vitest';
import { growLots } from './grow-lots';
import type { EmptyFootprint } from './grow-lots';

/** Open ground of 20 by 12, but for the tiles that `blocked` names. */
const open =
  (blocked: (x: number, y: number) => boolean = () => false) =>
  (x: number, y: number) =>
    x >= 0 && y >= 0 && x < 20 && y < 12 && !blocked(x, y);

/** A footprint of 5 by 4 on a street along the top. */
const north = (more: Partial<EmptyFootprint> = {}): EmptyFootprint => ({
  start: 2,
  end: 6,
  setback: 0,
  depth: 4,
  at: (along, back) => ({ x: along, y: back }),
  isOpen: open(),
  ...more,
});

/** One of the same size on a street along the bottom, back to back with it. */
const south = (more: Partial<EmptyFootprint> = {}): EmptyFootprint =>
  north({ at: (along, back) => ({ x: along, y: 11 - back }), ...more });

describe('growLots', () => {
  it('grows a footprint back to the end of the open ground', () => {
    // given
    const footprint = north();

    // when
    const lots = growLots([footprint], 4);

    // then
    expect(lots).toEqual([{ x: 2, y: 0, width: 5, height: 12 }]);
  });

  it('stops at the first row that is not wholly open', () => {
    // given
    const footprint = north({ isOpen: open((x, y) => x === 6 && y === 7) });

    // when
    const lots = growLots([footprint], 4);

    // then
    expect(lots).toEqual([{ x: 2, y: 0, width: 5, height: 7 }]);
  });

  it('starts where the building would have stood', () => {
    // given
    const footprint = north({ setback: 1 });

    // when
    const lots = growLots([footprint], 4);

    // then
    expect(lots).toEqual([{ x: 2, y: 1, width: 5, height: 11 }]);
  });

  it('shares the ground between two lots that lie back to back', () => {
    // given
    const footprints = [north(), south()];

    // when
    const lots = growLots(footprints, 4);

    // then
    expect(lots).toEqual([
      { x: 2, y: 0, width: 5, height: 6 },
      { x: 2, y: 6, width: 5, height: 6 },
    ]);
  });

  it('cuts a footprint short where a building took its back', () => {
    // given
    const footprint = north({ depth: 6, isOpen: open((_, y) => y === 5) });

    // when
    const lots = growLots([footprint], 4);

    // then
    expect(lots).toEqual([{ x: 2, y: 0, width: 5, height: 5 }]);
  });

  it('leaves out a footprint with too little ground left', () => {
    // given
    const footprint = north({ isOpen: open((_, y) => y === 3) });

    // when
    const lots = growLots([footprint], 4);

    // then
    expect(lots).toEqual([]);
  });

  it('leaves out a footprint that an earlier lot covers', () => {
    // given
    const footprints = [north(), north({ start: 5, end: 9 })];

    // when
    const lots = growLots(footprints, 4);

    // then
    expect(lots).toHaveLength(1);
  });
});
