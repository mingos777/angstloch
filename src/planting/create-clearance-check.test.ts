import { describe, expect, it } from 'vitest';
import type { Area } from '../core/area';
import type { Grid } from '../core/grid';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import { reserveTile } from '../pipeline/reserve-tile';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { mulberry32 } from '../test-helpers/mulberry32';
import { placeBuildings } from '../town/place-buildings';
import { placeSquares } from '../town/place-squares';
import { plantOrchard } from './plant-orchard';
import { plantVineyard } from './plant-vineyard';

const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);

const HOUSE: Area = { x: 12, y: 8, width: 6, height: 5 };

const CROPS = [
  ['plantOrchard', plantOrchard],
  ['plantVineyard', plantVineyard],
] as const;

/** Sets every tile of the house, reserved or not. */
const build = (tile: Tile, reserve: Reserve) =>
  step('build', {}, (state) => {
    for (let y = HOUSE.y; y < HOUSE.y + HOUSE.height; ++y) {
      for (let x = HOUSE.x; x < HOUSE.x + HOUSE.width; ++x) {
        stampTile(state, x, y, tile);
        reserveTile(state, x, y, reserve);
      }
    }
    return {};
  });

/** The fewest tiles between a crop and a tile of the kinds, diagonals included, up to 5. */
function gapTo(grid: Grid, kinds: readonly number[]): number {
  let least = 5;
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      if (!kinds.includes(grid.get(x, y))) {
        continue;
      }
      for (let dy = -least; dy <= least; ++dy) {
        for (let dx = -least; dx <= least; ++dx) {
          const tile = grid.get(x + dx, y + dy);
          if (tile === Tile.Tree || tile === Tile.Vine) {
            least = Math.min(least, Math.max(Math.abs(dx), Math.abs(dy)) - 1);
          }
        }
      }
    }
  }
  return least;
}

describe.each(CROPS)('the clearance of %s', (_, plant) => {
  const field = (
    seed: number,
    tile: Tile,
    reserve: Reserve,
    clearance?: number,
  ) =>
    pipeline(
      emptyMap({ width: 30, height: 20, tile: Tile.Grass }),
      [
        build(tile, reserve),
        plant({ fill: 1, ...(clearance !== undefined && { clearance }) }),
      ],
      { random: mulberry32(seed) },
    ).grid;

  it.each([
    [undefined, 1],
    [0, 0],
    [2, 2],
  ])('with %s keeps %d tiles off a building', (clearance, gap) => {
    // given
    const seeds = SEEDS;

    // when
    const gaps = seeds.map((seed) =>
      gapTo(field(seed, Tile.Wall, Reserve.Solid, clearance), [Tile.Wall]),
    );

    // then
    expect(Math.min(...gaps)).toBe(gap);
  });

  it('keeps off a wall that nothing reserved', () => {
    // given
    const reserve = Reserve.None;

    // when
    const gaps = SEEDS.map((seed) =>
      gapTo(field(seed, Tile.Wall, reserve), [Tile.Wall]),
    );

    // then
    expect(Math.min(...gaps)).toBe(1);
  });

  it('plants right up to a road', () => {
    // given
    const road = Tile.Road;

    // when
    const gaps = SEEDS.map((seed) =>
      gapTo(field(seed, road, Reserve.None), [road]),
    );

    // then
    expect(Math.min(...gaps)).toBe(0);
  });

  it('leaves a farmstead free to walk round', () => {
    for (const seed of SEEDS) {
      // given
      const steps = [placeSquares(), placeBuildings(), plant()] as const;

      // when
      const { grid } = pipeline(
        emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
        steps,
        { random: mulberry32(seed) },
      );

      // then
      expect(
        gapTo(grid, [Tile.Wall, Tile.Door, Tile.Road]),
      ).toBeGreaterThanOrEqual(1);
    }
  });

  it.each([-1, 0.5])('throws a RangeError for %d', (clearance) => {
    // given
    const run = () => plant({ clearance });

    // when
    const attempt = expect(run);

    // then
    attempt.toThrow(RangeError);
  });
});
