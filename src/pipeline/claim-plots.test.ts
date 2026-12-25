import { describe, expect, it } from 'vitest';
import { Tile } from '../core/tile';
import { mulberry32 } from '../test-helpers/mulberry32';
import { emptyMap } from './empty-map';
import type { MapState } from './map-state';
import { placeAreas } from './place-areas';
import type { Plot } from './plot';
import { Reserve } from './reserve';
import { reserveTile } from './reserve-tile';
import { stampTile } from './stamp-tile';

const NORTH: Plot = {
  kind: 'block',
  area: { x: 1, y: 1, width: 10, height: 6 },
};
const SOUTH: Plot = {
  kind: 'block',
  area: { x: 1, y: 10, width: 8, height: 5 },
};
const GARDEN: Plot = {
  kind: 'garden',
  area: { x: 20, y: 2, width: 6, height: 6 },
};

function mapWith(...plots: Plot[]): MapState {
  return {
    ...emptyMap({ width: 40, height: 20, tile: Tile.Grass })(),
    plots,
  };
}

/** Takes the plots of the kinds as a step called `plant` does. */
function take(
  state: MapState,
  kinds: string[],
  count?: { min: number; max: number },
  seed = 1,
) {
  return placeAreas(state, mulberry32(seed), { plots: kinds }, count, {
    step: 'plant',
  });
}

describe('placeAreas with area.plots', () => {
  it('returns every plot of the kinds without a count', () => {
    // given
    const state = mapWith(NORTH, GARDEN, SOUTH);

    // when
    const boxes = take(state, ['block']);

    // then
    expect(boxes).toEqual([NORTH.area, SOUTH.area]);
  });

  it('claims the plots it returns and no other', () => {
    // given
    const state = mapWith(NORTH, GARDEN);

    // when
    take(state, ['block']);

    // then
    expect(state.plots).toEqual([{ ...NORTH, usedBy: 'plant' }, GARDEN]);
  });

  it('leaves the list it was given alone', () => {
    // given
    const plots = [NORTH];
    const state = mapWith();
    state.plots = plots;

    // when
    take(state, ['block']);

    // then
    expect(plots).toEqual([NORTH]);
  });

  it('passes over a plot that a step has claimed', () => {
    // given
    const state = mapWith(NORTH, SOUTH);
    take(state, ['block'], { min: 1, max: 1 });

    // when
    const boxes = take(state, ['block']);

    // then
    expect(boxes).toHaveLength(1);
    expect(take(state, ['block'])).toEqual([]);
  });

  it('claims the plots that overlap the one it takes', () => {
    // given
    const lot = { kind: 'lot', area: { x: 9, y: 5, width: 6, height: 6 } };
    const state = mapWith(NORTH, lot);

    // when
    take(state, ['block']);

    // then
    expect(state.plots?.map(({ usedBy }) => usedBy)).toEqual([
      'plant',
      'plant',
    ]);
  });

  it('never returns two plots that overlap', () => {
    // given
    const inside = {
      kind: 'garden',
      area: { x: 3, y: 3, width: 3, height: 3 },
    };
    const state = mapWith(NORTH, inside);

    // when
    const boxes = take(state, ['garden', 'block']);

    // then
    expect(boxes).toEqual([NORTH.area]);
  });

  it('takes a plot marked after its ground was claimed', () => {
    // given
    const state = mapWith(NORTH);
    take(state, ['block']);
    const part = { kind: 'block', area: { x: 2, y: 2, width: 3, height: 3 } };
    state.plots = [...(state.plots ?? []), part];

    // when
    const boxes = take(state, ['block']);

    // then
    expect(boxes).toEqual([part.area]);
  });

  it('passes over a plot with something built on it', () => {
    // given
    const state = mapWith(NORTH, SOUTH);
    stampTile(state, 10, 6, Tile.Road);

    // when
    const boxes = take(state, ['block']);

    // then
    expect(boxes).toEqual([SOUTH.area]);
  });

  it('passes over a plot with a reserved tile', () => {
    // given
    const state = mapWith(NORTH, SOUTH);
    reserveTile(state, 1, 10, Reserve.Solid);

    // when
    const boxes = take(state, ['block']);

    // then
    expect(boxes).toEqual([NORTH.area]);
  });

  it('takes a plot with ground cover on it', () => {
    // given
    const state = mapWith(NORTH);
    state.grid.set(2, 2, Tile.Tree);
    state.prunable[2 * state.grid.width + 2] = 1;

    // when
    const boxes = take(state, ['block']);

    // then
    expect(boxes).toEqual([NORTH.area]);
  });

  it('picks as many as the count says, not always the first', () => {
    // given
    const seeds = Array.from({ length: 20 }, (_, seed) => seed);

    // when
    const picks = seeds.map((seed) =>
      take(mapWith(NORTH, SOUTH), ['block'], { min: 1, max: 1 }, seed),
    );

    // then
    expect(picks.every((boxes) => boxes.length === 1)).toBe(true);
    expect(new Set(picks.map(([box]) => box?.y)).size).toBe(2);
  });

  it('returns what there is when the count asks for more', () => {
    // given
    const state = mapWith(NORTH);

    // when
    const boxes = take(state, ['block'], { min: 5, max: 5 });

    // then
    expect(boxes).toEqual([NORTH.area]);
  });

  it('returns nothing on a map without plots', () => {
    // given
    const state = emptyMap({ width: 40, height: 20, tile: Tile.Grass })();

    // when
    const boxes = take(state, ['block']);

    // then
    expect(boxes).toEqual([]);
  });

  it('trims a plot to the lattice', () => {
    // given
    const state = mapWith(NORTH);

    // when
    const boxes = placeAreas(
      state,
      mulberry32(1),
      { plots: ['block'] },
      undefined,
      { lattice: true },
    );

    // then
    expect(boxes).toEqual([{ x: 2, y: 2, width: 9, height: 5 }]);
  });

  it('passes over a plot that holds no box on the lattice', () => {
    // given
    const strip = { kind: 'block', area: { x: 1, y: 1, width: 1, height: 8 } };
    const state = mapWith(strip);

    // when
    const boxes = placeAreas(
      state,
      mulberry32(1),
      { plots: ['block'] },
      undefined,
      { lattice: true },
    );

    // then
    expect(boxes).toEqual([]);
    expect(state.plots).toEqual([strip]);
  });

  it('passes over a plot that accepts turns down', () => {
    // given
    const state = mapWith(NORTH, SOUTH);

    // when
    const boxes = placeAreas(
      state,
      mulberry32(1),
      { plots: ['block'] },
      undefined,
      { accepts: ({ width }) => width >= 10 },
    );

    // then
    expect(boxes).toEqual([NORTH.area]);
  });

  it('takes each plot by the chance, and leaves the rest open', () => {
    // given
    const plots = Array.from({ length: 200 }, (_, i) => ({
      kind: 'field',
      area: { x: (i % 20) * 2, y: Math.floor(i / 20) * 2, width: 1, height: 1 },
    }));
    const state = mapWith(...plots);
    const area = { plots: ['field'], chance: 0.3 };

    // when
    const boxes = placeAreas(state, mulberry32(1), area, undefined, {
      step: 'plant',
    });

    // then
    expect(boxes.length).toBeGreaterThan(40);
    expect(boxes.length).toBeLessThan(80);
    expect(
      state.plots
        ?.filter(({ usedBy }) => usedBy === 'plant')
        .map((plot) => plot.area),
    ).toEqual(boxes);
    expect(take(state, ['field'])).toHaveLength(200 - boxes.length);
  });

  it.each([
    [0, []],
    [1, [NORTH.area, SOUTH.area]],
  ])('takes none or all of them at a chance of %i', (chance, expected) => {
    // given
    const state = mapWith(NORTH, SOUTH);

    // when
    const boxes = placeAreas(
      state,
      mulberry32(1),
      { plots: ['block'], chance },
      undefined,
    );

    // then
    expect(boxes).toEqual(expected);
  });
});
