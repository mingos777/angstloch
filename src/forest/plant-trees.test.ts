import { describe, expect, it } from 'vitest';
import { Tile } from '../core/tile';
import type { Area } from '../core/area';
import { layHedges } from '../planting/lay-hedges';
import { layStreets } from '../town/lay-streets';
import { placeBuildings } from '../town/place-buildings';
import { Reserve } from '../pipeline/reserve';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { mulberry32 } from '../test-helpers/mulberry32';
import { plantTrees } from './plant-trees';

const base = emptyMap({ width: 30, height: 20, tile: Tile.Grass });

function count(
  grid: { width: number; height: number; get(x: number, y: number): Tile },
  tile: Tile,
) {
  let total = 0;
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      total += grid.get(x, y) === tile ? 1 : 0;
    }
  }
  return total;
}

const FULL = { min: 1, max: 1 };

const holds = (area: Area, x: number, y: number) =>
  x >= area.x &&
  y >= area.y &&
  x < area.x + area.width &&
  y < area.y + area.height;

describe('plantTrees', () => {
  it("plants a tile of the game's own", () => {
    // given
    const step = plantTrees({ tile: 130, density: { min: 1, max: 1 } });

    // when
    const { grid } = pipeline(base, [step], { random: mulberry32(1) });

    // then
    expect(grid.get(0, 0)).toBe(130);
  });

  it('plants trees on grass', () => {
    // given
    const step = plantTrees({ density: { min: 0.2, max: 0.2 } });

    // when
    const { grid } = pipeline(base, [step], { random: mulberry32(1) });

    // then
    const trees = count(grid, Tile.Tree);
    expect(trees).toBeGreaterThan(60);
    expect(trees).toBeLessThan(180);
  });

  it('plants only on tiles that hold the base tile', () => {
    // given
    const state = base();
    for (let y = 0; y < state.grid.height; ++y) {
      state.grid.set(5, y, Tile.Road);
    }

    // when
    plantTrees({ density: { min: 1, max: 1 } })(state, {
      random: mulberry32(1),
    });

    // then
    for (let y = 0; y < state.grid.height; ++y) {
      expect(state.grid.get(5, y)).toBe(Tile.Road);
      expect(state.grid.get(4, y)).toBe(Tile.Tree);
    }
  });

  it('marks what it plants as prunable, and nothing else', () => {
    // given
    const state = base();
    state.grid.set(0, 0, Tile.Road);

    // when
    plantTrees({ density: { min: 0.3, max: 0.3 } })(state, {
      random: mulberry32(2),
    });

    // then
    const prunable = state.prunable.reduce((sum, byte) => sum + byte, 0);
    expect(prunable).toBe(count(state.grid, Tile.Tree));
    expect(state.prunable[0]).toBe(0);
    state.prunable.forEach((byte, at) => {
      expect(byte === 1).toBe(
        state.grid.get(at % 30, Math.floor(at / 30)) === Tile.Tree,
      );
    });
  });

  it('plants nothing when the density is 0', () => {
    // given
    const step = plantTrees({ density: { min: 0, max: 0 } });

    // when
    const { grid } = pipeline(base, [step]);

    // then
    expect(count(grid, Tile.Tree)).toBe(0);
  });

  it('plants every base tile when the density is 1', () => {
    // given
    const step = plantTrees({ density: { min: 1, max: 1 } });

    // when
    const { grid } = pipeline(base, [step]);

    // then
    expect(count(grid, Tile.Tree)).toBe(30 * 20);
  });

  it('plants at the density of min where the noise is at its lowest', () => {
    // given
    const step = plantTrees({ noise: () => -1, density: { min: 0, max: 1 } });

    // when
    const { grid } = pipeline(base, [step]);

    // then
    expect(count(grid, Tile.Tree)).toBe(0);
  });

  it('plants at the density of max where the noise is at its highest', () => {
    // given
    const step = plantTrees({ noise: () => 1, density: { min: 0, max: 1 } });

    // when
    const { grid } = pipeline(base, [step]);

    // then
    expect(count(grid, Tile.Tree)).toBe(30 * 20);
  });

  it('plants the tile it is given, on any base', () => {
    // given
    const dirt = emptyMap({ width: 10, height: 10, tile: Tile.Floor });
    const step = plantTrees({ tile: Tile.Wall, density: { min: 1, max: 1 } });

    // when
    const { grid, base: ground } = pipeline(dirt, [step]);

    // then
    expect(ground).toBe(Tile.Floor);
    expect(count(grid, Tile.Wall)).toBe(100);
  });

  it('gives the same forest for the same seed', () => {
    // given
    const step = plantTrees();

    // when
    const first = pipeline(base, [step], { random: mulberry32(9) });
    const second = pipeline(base, [step], { random: mulberry32(9) });

    // then
    expect(first.grid.toString()).toBe(second.grid.toString());
  });

  it('gives a different forest for another seed', () => {
    // given
    const step = plantTrees({ density: { min: 0.3, max: 0.3 } });

    // when
    const first = pipeline(base, [step], { random: mulberry32(1) });
    const second = pipeline(base, [step], { random: mulberry32(2) });

    // then
    expect(first.grid.toString()).not.toBe(second.grid.toString());
  });

  it.each([
    ['density.min', { density: { min: -0.1, max: 0.2 } }],
    ['density.max', { density: { min: 0, max: 1.5 } }],
    ['density.min', { density: { min: 0.5, max: 0.2 } }],
    ['tile', { tile: 256 }],
    ['count', { count: { min: -1, max: 1 } }],
    ['scaleX', { scaleX: 0 }],
    ['octaves', { octaves: 0 }],
    ['persistence', { persistence: 2 }],
  ])('throws a RangeError at once for a bad %s', (_name, options) => {
    // given
    const bad = options;

    // when
    const call = () => plantTrees(bad);

    // then
    expect(call).toThrow(RangeError);
  });

  it('plants the same forest with an area as big as the map as without one', () => {
    // given
    const area = { width: { min: 30, max: 30 }, height: { min: 20, max: 20 } };

    // when
    const whole = pipeline(base, [plantTrees()], { random: mulberry32(3) });
    const sized = pipeline(base, [plantTrees({ area, count: FULL })], {
      random: mulberry32(3),
    });

    // then
    expect(sized.grid.toString()).toBe(whole.grid.toString());
  });

  it('plants nothing outside its areas', () => {
    // given
    const step = plantTrees({
      density: FULL,
      area: { width: { min: 6, max: 6 }, height: { min: 5, max: 5 } },
      count: { min: 2, max: 2 },
    });

    // when
    const { grid } = pipeline(base, [step], { random: mulberry32(1) });

    // then
    expect(count(grid, Tile.Tree)).toBe(2 * 6 * 5);
  });

  it('puts a smaller area over anything, and plants only the ground in it', () => {
    // given
    const state = base();
    for (let x = 0; x < 30; ++x) {
      state.grid.set(x, 10, Tile.Road);
    }

    // when
    plantTrees({
      density: FULL,
      area: { width: { min: 4, max: 4 }, height: { min: 20, max: 20 } },
    })(state, { random: mulberry32(1) });

    // then
    expect(count(state.grid, Tile.Road)).toBe(30);
    expect(count(state.grid, Tile.Tree)).toBe(4 * 19);
  });

  it('plants the empty lots of a town, and nothing else', () => {
    // given
    const steps = [
      layStreets(),
      placeBuildings({ fill: 0.5 }),
      plantTrees({ density: FULL, area: { plots: ['lot'] } }),
    ] as const;

    // when
    const { grid, plots } = pipeline(
      emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
      steps,
      { random: mulberry32(1) },
    );

    // then
    const lots = plots.filter(({ kind }) => kind === 'lot');
    expect(lots.length).toBeGreaterThan(0);
    expect(lots.every(({ usedBy }) => usedBy === 'plantTrees')).toBe(true);
    for (let y = 0; y < 40; ++y) {
      for (let x = 0; x < 80; ++x) {
        if (grid.get(x, y) === Tile.Tree) {
          expect(lots.some(({ area }) => holds(area, x, y))).toBe(true);
        }
      }
    }
  });

  it('keeps the ways through doors and hedge openings clear', () => {
    // given
    const steps = [
      layStreets(),
      layHedges({ around: 1, split: 1, tile: 130 }),
      placeBuildings({ backDoors: 1, hedged: 0.5 }),
      plantTrees({ density: FULL }),
    ] as const;

    // when
    const { grid, hedges, roomExits } = pipeline(
      emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
      steps,
      { random: mulberry32(1) },
    );

    // then
    const openings = hedges.flatMap(({ openings: around, splitOpening }) =>
      splitOpening ? [...around, splitOpening] : around,
    );
    expect(openings.length).toBeGreaterThan(0);
    for (const { x, y, width, height } of openings) {
      for (let dy = 0; dy < height; ++dy) {
        for (let dx = 0; dx < width; ++dx) {
          expect(grid.get(x + dx, y + dy)).not.toBe(Tile.Tree);
        }
      }
    }
    expect(roomExits.length).toBeGreaterThan(0);
    for (const { position } of roomExits) {
      for (const [dx, dy] of [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ] as const) {
        expect(grid.get(position.x + dx, position.y + dy)).not.toBe(Tile.Tree);
      }
    }
  });

  it('plants no reserved tile', () => {
    // given
    const state = base();
    state.reserved[0] = Reserve.Solid;

    // when
    plantTrees({ density: FULL })(state);

    // then
    expect(state.grid.get(0, 0)).toBe(Tile.Grass);
  });

  it('throws a RangeError for an area larger than the map', () => {
    // given
    const step = plantTrees({ area: { width: { min: 31, max: 31 } } });

    // when
    const call = () => pipeline(base, [step]);

    // then
    expect(call).toThrow(RangeError);
  });
});
