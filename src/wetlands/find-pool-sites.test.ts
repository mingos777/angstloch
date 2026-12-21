import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../test-helpers/mulberry32';
import { findPoolSites } from './find-pool-sites';

const WIDTH = 30;
const HEIGHT = 30;
const everywhere = new Uint8Array(WIDTH * HEIGHT).fill(1);

describe('findPoolSites', () => {
  it('finds as many pools as the count asks for when there is room', () => {
    // given
    const count = { min: 3, max: 3 };

    // when
    const sites = findPoolSites(
      everywhere,
      WIDTH,
      HEIGHT,
      count,
      { min: 2, max: 2 },
      mulberry32(1),
    );

    // then
    expect(sites).toHaveLength(3);
  });

  it('keeps every tile of a pool on the tiles that fit', () => {
    // given
    const fits = new Uint8Array(WIDTH * HEIGHT);
    for (let y = 10; y < 13; ++y) {
      for (let x = 10; x < 13; ++x) {
        fits[y * WIDTH + x] = 1;
      }
    }

    // when
    const sites = findPoolSites(
      fits,
      WIDTH,
      HEIGHT,
      { min: 1, max: 1 },
      { min: 2, max: 2 },
      mulberry32(1),
    );

    // then
    expect(sites).toEqual([{ x: 11, y: 11, radius: 2 }]);
  });

  it('leaves out the pools with no room', () => {
    // given
    const count = { min: 50, max: 50 };

    // when
    const sites = findPoolSites(
      everywhere,
      WIDTH,
      HEIGHT,
      count,
      { min: 4, max: 4 },
      mulberry32(1),
    );

    // then
    expect(sites.length).toBeGreaterThan(0);
    expect(sites.length).toBeLessThan(50);
  });

  it('keeps a tile between two pools', () => {
    // given
    const count = { min: 20, max: 20 };

    // when
    const sites = findPoolSites(
      everywhere,
      WIDTH,
      HEIGHT,
      count,
      { min: 2, max: 2 },
      mulberry32(1),
    );

    // then: the 3 by 3 pools lie at least 4 tiles apart along an axis
    for (const one of sites) {
      for (const other of sites) {
        if (one !== other) {
          expect(
            Math.max(Math.abs(one.x - other.x), Math.abs(one.y - other.y)),
          ).toBeGreaterThanOrEqual(4);
        }
      }
    }
  });
});
