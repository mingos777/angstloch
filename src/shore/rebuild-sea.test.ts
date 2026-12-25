import { describe, expect, it } from 'vitest';
import { createSimplexNoise } from '../noise/create-simplex-noise';
import { mulberry32 } from '../test-helpers/mulberry32';
import { planSea } from './plan-sea';
import { rebuildSea } from './rebuild-sea';
import { traceCoast } from './trace-coast';

const SEEDS = Array.from({ length: 150 }, (_, i) => i + 1);

describe('rebuildSea', () => {
  it.each([
    [60, 40],
    [80, 12],
    [1, 20],
    [20, 1],
    [5, 5],
  ])('rebuilds the sea exactly on a map of %i by %i', (width, height) => {
    // given
    const seas = SEEDS.map((seed) => {
      const random = mulberry32(seed);
      const angle = random() * 360;
      const noise = createSimplexNoise(random);
      const sea = planSea({
        mapWidth: width,
        mapHeight: height,
        angle: (angle * Math.PI) / 180,
        reach: 0.1 + 0.8 * random(),
        windiness: 1,
        bend: (along) => noise(along / 15, 0),
      });
      return { sea, angle, coast: traceCoast(sea, width, height) };
    }).filter(({ coast }) => coast.length > 0);

    // when
    const rebuilt = seas.map((shore) => rebuildSea(shore, width, height));

    // then
    expect(rebuilt).toEqual(seas.map(({ sea }) => sea));
  });

  it('has no sea without a coast', () => {
    // given
    const shore = { angle: 0, coast: [] };

    // when
    const sea = rebuildSea(shore, 3, 2);

    // then
    expect([...sea]).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('refuses a coast that does not cross the map', () => {
    // given
    const shore = { angle: 0, coast: [{ x: 1, y: 1 }] };

    // when
    const rebuild = () => rebuildSea(shore, 3, 3);

    // then
    expect(rebuild).toThrow(RangeError);
  });
});
