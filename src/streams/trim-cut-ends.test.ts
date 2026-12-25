import { describe, expect, it } from 'vitest';
import type { Point } from '../core/point';
import { traceTiles } from '../roads/trace-tiles';
import { mulberry32 } from '../test-helpers/mulberry32';
import { buildStreams } from './build-streams';
import { createStreamTerrain } from './create-stream-terrain';
import { trimCutEnds } from './trim-cut-ends';

/** A straight stream, 1 tile wide, that runs top to bottom on a map of 40 by 30 tiles. */
const terrain = createStreamTerrain(
  buildStreams(40, 30, mulberry32(3), {
    angle: 90,
    windiness: 0,
    width: { min: 1, max: 1 },
  }),
);
const streamX = terrain.centers.find(({ y }) => y === 0)?.x ?? 0;
const verge = terrain.verge(2);
const row = (from: number, to: number) =>
  traceTiles({ x: from, y: 15 }, { x: to, y: 15 });

describe('trimCutEnds', () => {
  it('takes a cut end in the water back to the last tile clear of the verge', () => {
    // given
    const road = row(0, streamX);

    // when
    const trimmed = trimCutEnds(terrain, road, verge, {
      start: false,
      end: true,
    });

    // then
    expect(trimmed).toEqual(row(0, streamX - 3));
  });

  it('does the same at the start', () => {
    // given
    const road = row(streamX, 39);

    // when
    const trimmed = trimCutEnds(terrain, road, verge, {
      start: true,
      end: false,
    });

    // then
    expect(trimmed).toEqual(row(streamX + 3, 39));
  });

  it('leaves an end alone that was not cut', () => {
    // given
    const road = row(0, streamX);

    // when
    const trimmed = trimCutEnds(terrain, road, verge, {
      start: false,
      end: false,
    });

    // then
    expect(trimmed).toEqual(road);
  });

  it('keeps a cut end on the far bank, for the road to cross to', () => {
    // given
    const road = row(0, streamX + 5);

    // when
    const trimmed = trimCutEnds(terrain, road, verge, {
      start: false,
      end: true,
    });

    // then
    expect(trimmed).toEqual(road);
  });

  it('does not end on the far bank when there is but a scrap of land', () => {
    // given
    const sizes = terrain.sizes.map((size, piece) =>
      piece === terrain.pieces[15 * 40 + streamX + 5] ? 5 : size,
    );

    // when
    const trimmed = trimCutEnds(
      { ...terrain, sizes },
      row(0, streamX + 5),
      verge,
      { start: false, end: true },
    );

    // then
    expect(trimmed).toEqual(row(0, streamX - 3));
  });

  it('goes no further back than where the road is attached to another', () => {
    // given
    const attached: Point = { x: streamX - 1, y: 15 };

    // when
    const trimmed = trimCutEnds(terrain, row(0, streamX), verge, {
      start: false,
      end: true,
      attached,
    });

    // then
    expect(trimmed.at(-1)).toEqual(attached);
  });

  it('leaves a road as it is that never leaves the verge', () => {
    // given
    const road = traceTiles({ x: streamX, y: 5 }, { x: streamX, y: 20 });

    // when
    const trimmed = trimCutEnds(terrain, road, verge, {
      start: true,
      end: true,
    });

    // then
    expect(trimmed).toEqual(road);
  });
});
