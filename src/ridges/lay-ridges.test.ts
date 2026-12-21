import { describe, expect, it } from 'vitest';
import type { Grid } from '../core/grid';
import { Tile } from '../core/tile';
import type { TileValue } from '../core/tile-value';
import { plantTrees } from '../forest/plant-trees';
import type { NoiseFunction } from '../noise/noise-function';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import { reserveTile } from '../pipeline/reserve-tile';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { mulberry32 } from '../test-helpers/mulberry32';
import { labelGround } from './label-ground';
import { layRidges } from './lay-ridges';
import type { LayRidgesOptions } from './lay-ridges-options';

const base = emptyMap({ width: 60, height: 30, tile: Tile.Grass });
const small = emptyMap({ width: 9, height: 5, tile: Tile.Grass });

/** Noise in tile units, with no gaps and no pieces dropped. */
const EXACT: LayRidgesOptions = {
  scaleX: 1,
  scaleY: 1,
  gaps: 0,
  minLength: 1,
  clearance: 0,
};

/** Noise that is 0, a ridge, on the tiles `isRidge` picks, and 1 elsewhere. */
function ridgeWhere(isRidge: (x: number, y: number) => boolean): NoiseFunction {
  return (x, y) => (isRidge(Math.floor(x), Math.floor(y)) ? 0 : 1);
}

function count(grid: Grid, tile: TileValue): number {
  let total = 0;
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      total += grid.get(x, y) === tile ? 1 : 0;
    }
  }
  return total;
}

/** How many pieces of ground, joined along edges, the map has: every tile but walls, stone and deep water. */
function groundPieces(grid: Grid): number {
  const ground = new Uint8Array(grid.width * grid.height);
  for (let at = 0; at < ground.length; ++at) {
    const tile = grid.get(at % grid.width, Math.floor(at / grid.width));
    ground[at] =
      tile === Tile.Wall || tile === Tile.Stone || tile === Tile.DeepWater
        ? 0
        : 1;
  }
  return Math.max(0, ...labelGround(ground, grid.width, grid.height));
}

/** How many 2x2 blocks hold two stones that touch only at a corner. */
function cornerContacts(grid: Grid): number {
  const stone = (x: number, y: number) => grid.get(x, y) === Tile.Stone;
  let found = 0;
  for (let y = 0; y < grid.height - 1; ++y) {
    for (let x = 0; x < grid.width - 1; ++x) {
      const [a, b, c, d] = [
        stone(x, y),
        stone(x + 1, y),
        stone(x, y + 1),
        stone(x + 1, y + 1),
      ];
      found += (a && d && !b && !c) || (b && c && !a && !d) ? 1 : 0;
    }
  }
  return found;
}

describe('layRidges', () => {
  it('lays ridges of stone on grass', () => {
    // given
    const ridges = layRidges();

    // when
    const { grid } = pipeline(base, [ridges], { random: mulberry32(1) });

    // then
    expect(count(grid, Tile.Stone)).toBeGreaterThan(0);
  });

  it('lays no rock with a thickness of 0', () => {
    // given
    const ridges = layRidges({ thickness: 0 });

    // when
    const { grid } = pipeline(base, [ridges], { random: mulberry32(1) });

    // then
    expect(count(grid, Tile.Stone)).toBe(0);
  });

  it('breaks away the share of the ridges given by gaps', () => {
    // given
    const noise = ridgeWhere((x, y) => y === 2 && x >= 1 && x <= 7);
    const ridges = layRidges({ ...EXACT, noise, gaps: 0.5 });

    // when
    const { grid } = pipeline(small, [ridges], { random: mulberry32(1) });

    // then
    expect(count(grid, Tile.Stone)).toBe(7 - Math.round(7 * 0.5));
  });

  it.each([1, 2, 3, 4, 5])(
    'never cuts the ground apart, even with thick, unbroken ridges (seed %i)',
    (seed) => {
      // given
      const ridges = layRidges({
        thickness: 0.3,
        gaps: 0,
        scaleX: 12,
        scaleY: 12,
      });

      // when
      const { grid } = pipeline(base, [ridges], { random: mulberry32(seed) });

      // then
      expect(groundPieces(grid)).toBe(1);
    },
  );

  it('fills a hole of ground smaller than minLength', () => {
    // given
    const noise = ridgeWhere(
      (x, y) => x >= 1 && x <= 3 && y >= 1 && y <= 3 && !(x === 2 && y === 2),
    );
    const ridges = layRidges({ ...EXACT, noise, minLength: 2 });

    // when
    const { grid } = pipeline(small, [ridges], { random: mulberry32(1) });

    // then
    expect(grid.get(2, 2)).toBe(Tile.Stone);
  });

  it('cuts a way out of a pocket of minLength tiles or more', () => {
    // given
    const noise = ridgeWhere(
      (x, y) => x >= 1 && x <= 3 && y >= 1 && y <= 3 && !(x === 2 && y === 2),
    );
    const ridges = layRidges({ ...EXACT, noise, minLength: 1 });

    // when
    const { grid } = pipeline(small, [ridges], { random: mulberry32(1) });

    // then
    expect(grid.get(2, 2)).toBe(Tile.Grass);
    expect(count(grid, Tile.Stone)).toBe(7);
  });

  it('lays rock over ground cover', () => {
    // given
    const steps = [
      plantTrees({ density: { min: 1, max: 1 } }),
      layRidges({ ...EXACT, noise: () => 0 }),
    ];

    // when
    const { grid } = pipeline(small, steps, { random: mulberry32(1) });

    // then
    expect(count(grid, Tile.Stone)).toBe(45);
  });

  it('leaves the rock it lays not prunable', () => {
    // given
    const steps = [
      plantTrees({ density: { min: 1, max: 1 } }),
      layRidges({ ...EXACT, noise: () => 0 }),
    ];

    // when
    const { prunable } = pipeline(small, steps, { random: mulberry32(1) });

    // then
    expect(prunable.every((byte) => byte === 0)).toBe(true);
  });

  it('keeps the clearance off a tile that is not free', () => {
    // given
    const road = step('road', {}, (state) => {
      stampTile(state, 4, 2, Tile.Road);
      return {};
    });
    const ridges = layRidges({ ...EXACT, noise: () => 0, clearance: 1 });

    // when
    const { grid } = pipeline(small, [road, ridges], {
      random: mulberry32(1),
    });

    // then
    expect(count(grid, Tile.Stone)).toBe(45 - 9);
    expect(grid.get(3, 1)).toBe(Tile.Grass);
    expect(grid.get(2, 2)).toBe(Tile.Stone);
  });

  it('lays no rock on a reserved tile', () => {
    // given
    const reserve = step('reserve', {}, (state) => {
      reserveTile(state, 4, 2, Reserve.Solid);
      return {};
    });
    const ridges = layRidges({ ...EXACT, noise: () => 0 });

    // when
    const { grid } = pipeline(small, [reserve, ridges], {
      random: mulberry32(1),
    });

    // then
    expect(grid.get(4, 2)).toBe(Tile.Grass);
  });

  it('drops a piece of rock shorter than minLength', () => {
    // given
    const noise = ridgeWhere((x, y) => y === 0 && x < 3);
    const ridges = layRidges({ ...EXACT, noise, minLength: 4 });

    // when
    const { grid } = pipeline(small, [ridges], { random: mulberry32(1) });

    // then
    expect(count(grid, Tile.Stone)).toBe(0);
  });

  it('keeps a piece of rock as long as minLength', () => {
    // given
    const noise = ridgeWhere((x, y) => y === 0 && x < 3);
    const ridges = layRidges({ ...EXACT, noise, minLength: 3 });

    // when
    const { grid } = pipeline(small, [ridges], { random: mulberry32(1) });

    // then
    expect(count(grid, Tile.Stone)).toBe(3);
  });

  it('counts tiles that touch diagonally as one piece', () => {
    // given
    const noise = ridgeWhere((x, y) => x === y + 1 && y >= 1 && y <= 3);
    const ridges = layRidges({ ...EXACT, noise, minLength: 3 });

    // when
    const { grid } = pipeline(small, [ridges], { random: mulberry32(1) });

    // then
    // the three tiles are kept, and closed into a staircase of five
    expect(count(grid, Tile.Stone)).toBe(5);
  });

  it('closes a diagonal crest into a staircase', () => {
    // given
    const noise = ridgeWhere((x, y) => x === y + 1 && y >= 1 && y <= 3);
    const ridges = layRidges({ ...EXACT, noise });

    // when
    const { grid } = pipeline(small, [ridges], { random: mulberry32(1) });

    // then
    expect(cornerContacts(grid)).toBe(0);
  });

  it.each([1, 2, 3, 4, 5])(
    'never lets rock touch rock only at a corner (seed %i)',
    (seed) => {
      // given
      const ridges = layRidges({ thickness: 0.06 });

      // when
      const { grid } = pipeline(base, [ridges], { random: mulberry32(seed) });

      // then
      expect(cornerContacts(grid)).toBe(0);
    },
  );

  it('closes a corner between its rock and stone already on the map', () => {
    // given
    const stone = step('stone', {}, (state) => {
      stampTile(state, 2, 2, Tile.Stone);
      return {};
    });
    const noise = ridgeWhere((x, y) => x === 3 && y === 3);
    const ridges = layRidges({ ...EXACT, noise });

    // when
    const { grid } = pipeline(small, [stone, ridges], {
      random: mulberry32(1),
    });

    // then
    expect(cornerContacts(grid)).toBe(0);
  });

  it('lays a wall instead of stone when asked', () => {
    // given
    const ridges = layRidges({ ...EXACT, noise: () => 0, tile: Tile.Wall });

    // when
    const { grid } = pipeline(small, [ridges], { random: mulberry32(1) });

    // then
    expect(count(grid, Tile.Wall)).toBe(45);
  });

  it('lays the given tile', () => {
    // given
    const ridges = layRidges({ ...EXACT, noise: () => 0, tile: 140 });

    // when
    const { grid } = pipeline(small, [ridges], { random: mulberry32(1) });

    // then
    expect(count(grid, 140)).toBe(45);
  });

  it('throws a RangeError before the first attempt for the base tile', () => {
    // given
    const ridges = layRidges({ tile: Tile.Grass });

    // when
    const run = () => pipeline(small, [ridges], { random: mulberry32(1) });

    // then
    expect(run).toThrow(RangeError);
    expect(run).toThrow('tile');
  });

  it.each<[string, LayRidgesOptions]>([
    ['thickness', { thickness: 1.5 }],
    ['gaps', { gaps: -0.1 }],
    ['gapScale', { gapScale: 0 }],
    ['minLength', { minLength: 0 }],
    ['clearance', { clearance: 1.5 }],
    ['tile', { tile: 256 }],
    ['scaleX', { scaleX: 0 }],
    ['octaves', { octaves: 0 }],
  ])('throws a RangeError at once for a bad %s', (name, options) => {
    // given
    const make = () => layRidges(options);

    // when / then
    expect(make).toThrow(RangeError);
    expect(make).toThrow(name);
  });
});
