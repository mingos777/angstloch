import { describe, expect, it } from 'vitest';
import type { Grid } from '../core/grid';
import { Tile } from '../core/tile';
import { plantTrees } from '../forest/plant-trees';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { step } from '../pipeline/step';
import { layShore } from '../shore/lay-shore';
import type { LayShoreOptions } from '../shore/lay-shore-options';
import { rebuildSea } from '../shore/rebuild-sea';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layFootbridges } from './lay-footbridges';
import type { LayFootbridgesOptions } from './lay-footbridges-options';
import { layRoads } from './lay-roads';
import { layStreams } from './lay-streams';
import type { LayStreamsOptions } from './lay-streams-options';

const base = emptyMap({ width: 80, height: 60, tile: Tile.Grass });
const solid = plantTrees({ density: { min: 1, max: 1 } });
/** A stream that runs left to right in a straight line. */
const LEVEL: LayStreamsOptions = { angle: 0, windiness: 0 };
/** A road that runs top to bottom in a straight line. */
const UPRIGHT = { angle: 90, windiness: 0, width: { min: 3, max: 3 } };

/** Dense trees, a stream, optionally a road across it, and the footbridges. */
function build(
  streams: LayStreamsOptions,
  {
    footbridges,
    road = false,
    seed = 1,
  }: {
    footbridges?: LayFootbridgesOptions;
    road?: boolean;
    seed?: number;
  } = {},
) {
  const random = { random: mulberry32(seed) };
  const bridge = layFootbridges(footbridges);
  return road
    ? pipeline(
        base,
        [solid, layStreams(streams), layRoads(UPRIGHT), bridge],
        random,
      )
    : pipeline(base, [solid, layStreams(streams), bridge], random);
}

function count(grid: Grid, tile: Tile) {
  let total = 0;
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      total += grid.get(x, y) === tile ? 1 : 0;
    }
  }
  return total;
}

/** The number of pieces that the tiles of dry land and bridges make, joined along edges. */
function pieces(grid: Grid): number {
  const seen = new Set<number>();
  const walkable = (x: number, y: number) =>
    grid.inBounds(x, y) &&
    grid.get(x, y) !== Tile.ShallowWater &&
    grid.get(x, y) !== Tile.DeepWater;
  let total = 0;
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      if (!walkable(x, y) || seen.has(y * grid.width + x)) {
        continue;
      }
      ++total;
      const pending = [[x, y] as const];
      seen.add(y * grid.width + x);
      for (let at = pending.pop(); at; at = pending.pop()) {
        for (const [nx, ny] of [
          [at[0] - 1, at[1]],
          [at[0] + 1, at[1]],
          [at[0], at[1] - 1],
          [at[0], at[1] + 1],
        ] as const) {
          if (walkable(nx, ny) && !seen.has(ny * grid.width + nx)) {
            seen.add(ny * grid.width + nx);
            pending.push([nx, ny]);
          }
        }
      }
    }
  }
  return total;
}

describe('layFootbridges', () => {
  it('ends no footbridge on deep water off the stream', () => {
    // given: a pool of deep water along the bank above the stream, but for
    // a gap from column 30 to 40
    const pool = step('pool', {}, ({ grid }) => {
      for (let x = 0; x < grid.width; ++x) {
        if (x >= 30 && x <= 40) {
          continue;
        }
        for (let y = 1; y < grid.height; ++y) {
          if (grid.get(x, y) === Tile.ShallowWater) {
            grid.set(x, y - 1, Tile.DeepWater);
            break;
          }
        }
      }
      return {};
    });
    const steps = [solid, layStreams(LEVEL), pool, layFootbridges()] as const;

    // when
    const { grid } = pipeline(base, steps, { random: mulberry32(1) });

    // then
    for (let y = 0; y < grid.height; ++y) {
      for (let x = 0; x < grid.width; ++x) {
        if (grid.get(x, y) === Tile.Bridge) {
          expect(x).toBeGreaterThanOrEqual(30);
          expect(x).toBeLessThanOrEqual(40);
        }
      }
    }
    expect(count(grid, Tile.Bridge)).toBeGreaterThan(0);
  });

  it('lays a footbridge across a stream that no road crosses', () => {
    // given
    const streams = { ...LEVEL, width: { min: 2, max: 2 } };

    // when
    const { grid, bridges } = build(streams);

    // then
    expect(bridges).toHaveLength(1);
    const [bridge] = bridges;
    expect(grid.get(bridge?.x ?? -1, bridge?.y ?? -1)).toBe(Tile.Bridge);
  });

  it('joins the land that the stream cuts in two', () => {
    // given
    const streams = { ...LEVEL, width: { min: 3, max: 3 } };

    // when
    const { grid } = build(streams);

    // then
    expect(pieces(grid)).toBe(1);
  });

  it('makes a footbridge one tile wide, across the whole stream', () => {
    // given
    const streams = { ...LEVEL, width: { min: 3, max: 3 } };

    // when
    const { grid } = build(streams);

    // then
    expect(count(grid, Tile.Bridge)).toBe(3);
  });

  it('clears the prunable bit of the tiles it stamps', () => {
    // given
    const streams = { ...LEVEL, width: { min: 2, max: 2 } };

    // when
    const { grid, prunable } = build(streams);

    // then
    for (let at = 0; at < prunable.length; ++at) {
      if (grid.get(at % 80, Math.floor(at / 80)) === Tile.Bridge) {
        expect(prunable[at]).toBe(0);
      }
    }
  });

  it('lays none across a stream 1 tile wide', () => {
    // given
    const streams = { ...LEVEL, width: { min: 1, max: 1 } };

    // when
    const { bridges } = build(streams);

    // then
    expect(bridges).toEqual([]);
  });

  it('lays no footbridge when a road crosses the stream', () => {
    // given
    const streams = LEVEL;

    // when
    const { bridges } = build(streams, { road: true });

    // then
    expect(bridges).toHaveLength(1);
  });

  it('reports the bridge of a road even when it lays no footbridge', () => {
    // given
    const streams = LEVEL;
    const { bridges: roadBridges } = pipeline(
      base,
      [solid, layStreams(streams), layRoads(UPRIGHT)],
      { random: mulberry32(1) },
    );

    // when
    const { bridges } = build(streams, { road: true });

    // then
    expect(bridges).toEqual(roadBridges);
  });

  it('lays no footbridge across a stream that has a spring', () => {
    // given
    const streams = { ...LEVEL, spring: true };

    // when
    const { grid, bridges } = build(streams);

    // then
    expect(bridges).toEqual([]);
    expect(count(grid, Tile.Bridge)).toBe(0);
  });

  it('lays footbridges up to the minimum', () => {
    // given
    const footbridges = { minimum: 3 };

    // when
    const { bridges } = build(LEVEL, { footbridges });

    // then
    expect(bridges).toHaveLength(3);
  });

  it('counts the bridges of roads towards the minimum', () => {
    // given
    const footbridges = { minimum: 3 };

    // when
    const { bridges } = build(LEVEL, { footbridges, road: true });

    // then
    expect(bridges).toHaveLength(3);
  });

  it('never lays a footbridge on the edge of the map', () => {
    // given
    const streams = {
      ...LEVEL,
      width: { min: 3, max: 3 },
      tributaries: { min: 2, max: 2 },
    };
    const footbridges = { minimum: 6 };

    // when
    const grids = [1, 2, 3, 4, 5, 6].map(
      (seed) => build(streams, { footbridges, seed }).grid,
    );

    // then
    for (const grid of grids) {
      for (let x = 0; x < grid.width; ++x) {
        expect(grid.get(x, 0)).not.toBe(Tile.Bridge);
        expect(grid.get(x, grid.height - 1)).not.toBe(Tile.Bridge);
      }
      for (let y = 0; y < grid.height; ++y) {
        expect(grid.get(0, y)).not.toBe(Tile.Bridge);
        expect(grid.get(grid.width - 1, y)).not.toBe(Tile.Bridge);
      }
    }
  });

  it('stamps the bridge tile it is given', () => {
    // given
    const footbridges = { bridgeTile: Tile.Door };
    const streams = { ...LEVEL, width: { min: 2, max: 2 } };

    // when
    const { grid } = build(streams, { footbridges });

    // then
    expect(count(grid, Tile.Door)).toBe(2);
    expect(count(grid, Tile.Bridge)).toBe(0);
  });

  it('is deterministic for the same seed', () => {
    // given
    const streams = { ...LEVEL, width: { min: 2, max: 3 } };
    const footbridges = { minimum: 2 };

    // when
    const a = build(streams, { footbridges, seed: 5 });
    const b = build(streams, { footbridges, seed: 5 });

    // then
    expect(a.grid.toString()).toBe(b.grid.toString());
    expect(a.bridges).toEqual(b.bridges);
  });

  it('throws a TypeError without streams in the state', () => {
    // given
    const run = () => pipeline(base, [layFootbridges() as never]);

    // then
    expect(run).toThrow(TypeError);
  });

  it('throws a RangeError for a bad minimum or bridge tile', () => {
    // given
    const badMinimum = () => layFootbridges({ minimum: 1.5 });
    const badTile = () => layFootbridges({ bridgeTile: 256 });

    // then
    expect(badMinimum).toThrow(RangeError);
    expect(badTile).toThrow(RangeError);
  });

  describe('with a shore', () => {
    const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

    /** Lays a shore, streams 3 tiles wide and footbridges, and works out the sea. */
    function buildCoast(
      seed: number,
      shoreOptions: LayShoreOptions,
      streams: LayStreamsOptions,
      minimum = 0,
    ) {
      const result = pipeline(
        base,
        [
          layShore(shoreOptions),
          layStreams({ width: { min: 3, max: 3 }, ...streams }),
          layFootbridges({ minimum }),
        ],
        { random: mulberry32(seed) },
      );
      return { ...result, sea: rebuildSea(result.shore, 80, 60) };
    }

    /** The number of pieces of at least 20 tiles that the dry land and the bridges make, joined along edges. */
    function largePieces(grid: Grid): number {
      const seen = new Set<number>();
      let total = 0;
      for (let start = 0; start < grid.width * grid.height; ++start) {
        let size = 0;
        const pending = [start];
        for (let at = pending.pop(); at !== undefined; at = pending.pop()) {
          const x = at % grid.width;
          const y = Math.floor(at / grid.width);
          const tile = grid.get(x, y);
          if (
            seen.has(at) ||
            tile === Tile.ShallowWater ||
            tile === Tile.DeepWater
          ) {
            continue;
          }
          seen.add(at);
          ++size;
          for (const [nx, ny] of [
            [x - 1, y],
            [x + 1, y],
            [x, y - 1],
            [x, y + 1],
          ] as const) {
            if (grid.inBounds(nx, ny)) {
              pending.push(ny * grid.width + nx);
            }
          }
        }
        total += size >= 20 ? 1 : 0;
      }
      return total;
    }

    it('joins the land on both sides of a stream that runs into the sea', () => {
      // given
      const shore = { angle: 0, windiness: 0 };

      // when
      const { bridges, grid } = buildCoast(1, shore, LEVEL);

      // then
      expect(bridges).toHaveLength(1);
      expect(largePieces(grid)).toBe(1);
    });

    it('makes the land one piece, whatever the coast and the streams', () => {
      // given
      const tributaries = { min: 2, max: 2 };

      // when
      const maps = SEEDS.map((seed) =>
        buildCoast(
          seed,
          { windiness: 1 },
          { tributaries, tributaryWidth: { min: 2, max: 2 } },
        ),
      );

      // then
      expect(maps.map(({ grid }) => largePieces(grid))).toEqual(
        SEEDS.map(() => 1),
      );
    });

    it('joins the land between the branches of a delta', () => {
      // given
      const shore = { windiness: 1 };
      const streams = { width: { min: 6, max: 8 }, delta: {} };

      // when
      const maps = SEEDS.map((seed) => buildCoast(seed, shore, streams));

      // then
      expect(maps.map(({ grid }) => largePieces(grid))).toEqual(
        SEEDS.map(() => 1),
      );
    });

    it('joins the land on both sides of an estuary', () => {
      // given
      const shore = { windiness: 1 };
      const streams = { width: { min: 2, max: 3 }, estuary: {} };

      // when
      const maps = SEEDS.map((seed) => buildCoast(seed, shore, streams));

      // then
      expect(maps.map(({ grid }) => largePieces(grid))).toEqual(
        SEEDS.map(() => 1),
      );
    });

    it('never bridges the sea nor ends in it', () => {
      // given
      const shore = { angle: 0, windiness: 1 };

      // when
      const maps = SEEDS.map((seed) =>
        buildCoast(seed, shore, { angle: 0 }, 6),
      );

      // then
      for (const { grid, sea } of maps) {
        const wrong: number[] = [];
        for (let at = 0; at < sea.length; ++at) {
          const [x, y] = [at % 80, Math.floor(at / 80)];
          if (sea[at] === 1 && grid.get(x, y) === Tile.Bridge) {
            wrong.push(at);
          }
        }
        expect(wrong).toEqual([]);
      }
    });

    it('needs no footbridge for a spring that runs into the sea', () => {
      // given
      const shore = { angle: 0, windiness: 0 };

      // when
      const { bridges } = buildCoast(1, shore, { ...LEVEL, spring: true });

      // then
      expect(bridges).toEqual([]);
    });
  });
});
