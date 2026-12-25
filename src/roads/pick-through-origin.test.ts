import { describe, expect, it } from 'vitest';
import { createSimplexNoise } from '../noise/create-simplex-noise';
import { mulberry32 } from '../test-helpers/mulberry32';
import { pickRoadOrigin } from './pick-road-origin';
import { pickThroughOrigin } from './pick-through-origin';
import type { RoadMap } from './road-map';

const DOWN = Math.PI / 2;
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

/** A map of 40 by 40 tiles without roads, blocked where `isBlocked` says so. */
function createMap(isBlocked?: (x: number, y: number) => boolean): RoadMap {
  return {
    mapWidth: 40,
    mapHeight: 40,
    windiness: 0,
    noise: createSimplexNoise(mulberry32(1)),
    covered: new Uint8Array(1600),
    blocked:
      isBlocked &&
      Uint8Array.from({ length: 1600 }, (_, at) =>
        isBlocked(at % 40, Math.floor(at / 40)) ? 1 : 0,
      ),
    owner: new Int32Array(1600).fill(-1),
    roads: [],
    junctions: [],
  };
}

describe('pickThroughOrigin', () => {
  it('takes the first place on a map with nothing blocked', () => {
    // when
    const origin = pickThroughOrigin(createMap(), mulberry32(5), DOWN);

    // then
    expect(origin).toEqual(pickRoadOrigin(40, 40, mulberry32(5)));
  });

  it('keeps off a bay whose road would be cut at both ends', () => {
    // given: right of column 20 only a strip in the middle is open
    const map = createMap((x, y) => x >= 20 && (y < 8 || y >= 32));

    // when
    const origins = SEEDS.map((seed) =>
      pickThroughOrigin(map, mulberry32(seed), DOWN),
    );

    // then
    expect(origins.every(({ x }) => x < 20)).toBe(true);
  });

  it('takes the place with the longest road when none reaches the border', () => {
    // given: an open island, taller on the left
    const map = createMap(
      (x, y) => x < 5 || x >= 35 || y < (x < 20 ? 5 : 15) || y >= 35,
    );

    // when
    const { x } = pickThroughOrigin(map, mulberry32(2), DOWN);

    // then
    expect(x).toBeLessThan(20);
  });
});
