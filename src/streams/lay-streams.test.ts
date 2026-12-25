import { describe, expect, it } from 'vitest';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { step } from '../pipeline/step';
import { plantTrees } from '../forest/plant-trees';
import type { Point } from '../core/point';
import { layShore } from '../shore/lay-shore';
import type { LayShoreOptions } from '../shore/lay-shore-options';
import { rebuildSea } from '../shore/rebuild-sea';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layStreams } from './lay-streams';
import type { LayStreamsOptions } from './lay-streams-options';
import { rebuildStreamMap } from './rebuild-stream-map';

const base = emptyMap({ width: 60, height: 40, tile: Tile.Grass });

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

describe('layStreams', () => {
  it("lays its water over a tile of the game's own planted as ground cover", () => {
    // given
    const steps = [
      plantTrees({ tile: 130, density: { min: 1, max: 1 } }),
      layStreams({ angle: 0, windiness: 0 }),
    ];

    // when
    const { grid } = pipeline(base, steps, { random: mulberry32(1) });

    // then
    expect(count(grid, Tile.ShallowWater)).toBeGreaterThan(0);
  });

  it('paints shallow water along the stream', () => {
    // given
    const step = layStreams({
      angle: 0,
      windiness: 0,
      width: { min: 2, max: 2 },
    });

    // when
    const { grid } = pipeline(base, [step], { random: mulberry32(1) });

    // then
    expect(count(grid, Tile.ShallowWater)).toBe(120);
    expect(count(grid, Tile.DeepWater)).toBe(0);
  });

  it('puts deep water in the core of a wide stream', () => {
    // given
    const step = layStreams({
      angle: 0,
      windiness: 0,
      width: { min: 5, max: 5 },
    });

    // when
    const { grid } = pipeline(base, [step], { random: mulberry32(1) });

    // then
    expect(count(grid, Tile.DeepWater)).toBe(180);
    expect(count(grid, Tile.ShallowWater)).toBe(120);
  });

  it('uses the tiles it is given', () => {
    // given
    const step = layStreams({
      angle: 0,
      windiness: 0,
      width: { min: 5, max: 5 },
      shallowTile: Tile.Floor,
      deepTile: Tile.Wall,
    });

    // when
    const { grid } = pipeline(base, [step], { random: mulberry32(1) });

    // then
    expect(count(grid, Tile.Floor)).toBe(120);
    expect(count(grid, Tile.Wall)).toBe(180);
  });

  it('reports the streams, tributaries running with the water', () => {
    // given
    const step = layStreams({ tributaries: { min: 2, max: 2 } });

    // when
    const { streams } = pipeline(base, [step], { random: mulberry32(3) });

    // then
    expect(streams.map(({ kind }) => kind)).toEqual([
      'road',
      'branch',
      'branch',
    ]);
  });

  it('paints over what is there and clears its prunable bit', () => {
    // given
    const plant = plantTrees({ density: { min: 1, max: 1 } });
    const water = layStreams({
      angle: 0,
      windiness: 0,
      width: { min: 2, max: 2 },
    });

    // when
    const result = pipeline(base, [plant, water], { random: mulberry32(1) });

    // then
    expect(count(result.grid, Tile.Tree)).toBe(60 * 40 - 120);
    expect(result.prunable.reduce((sum, byte) => sum + byte, 0)).toBe(
      60 * 40 - 120,
    );
  });

  it('leaves the trees at the water by default', () => {
    // given
    const plant = plantTrees({ density: { min: 1, max: 1 } });
    const water = layStreams({
      angle: 0,
      windiness: 0,
      width: { min: 1, max: 1 },
    });

    // when
    const { grid, streams } = pipeline(base, [plant, water], {
      random: mulberry32(1),
    });

    // then
    const y = streams[0]?.points[20]?.y ?? 0;
    expect(grid.get(20, y + 1)).toBe(Tile.Tree);
    expect(grid.get(20, y - 1)).toBe(Tile.Tree);
  });

  it('clears the trees within the clearance beside the water', () => {
    // given
    const plant = plantTrees({ density: { min: 1, max: 1 } });
    const water = layStreams({
      angle: 0,
      windiness: 0,
      width: { min: 1, max: 1 },
      clearance: 3,
    });

    // when
    const { grid, streams } = pipeline(base, [plant, water], {
      random: mulberry32(1),
    });

    // then
    const y = streams[0]?.points[20]?.y ?? 0;
    for (let dy = -3; dy <= 3; ++dy) {
      expect(grid.get(20, y + dy)).not.toBe(Tile.Tree);
    }
    expect(grid.get(20, y + 4)).toBe(Tile.Tree);
    expect(grid.get(20, y - 4)).toBe(Tile.Tree);
  });

  it('thins the trees across the falloff', () => {
    // given
    const plant = plantTrees({ density: { min: 1, max: 1 } });
    const water = layStreams({
      angle: 0,
      windiness: 0,
      width: { min: 1, max: 1 },
      falloff: 3,
    });

    // when
    const { grid, streams } = pipeline(base, [plant, water], {
      random: mulberry32(1),
    });

    // then
    const y = streams[0]?.points[0]?.y ?? 0;
    const near = Array.from(
      { length: 60 },
      (_, x) => grid.get(x, y + 1) === Tile.Tree,
    );
    const far = Array.from(
      { length: 60 },
      (_, x) => grid.get(x, y + 4) === Tile.Tree,
    );
    expect(near.filter(Boolean).length).toBeLessThan(
      far.filter(Boolean).length,
    );
  });

  it('throws when roads are already in the state, without retrying', () => {
    // given
    let calls = 0;
    const roads = step<object, { roads: number[] }>(
      'roads',
      { adds: ['roads'] },
      () => ({ roads: [] }),
    );
    const water = layStreams();
    const counting = step('counting', {}, () => {
      ++calls;
      return {};
    });

    // when
    const call = () => pipeline(base, [counting, roads, water]);

    // then
    expect(call).toThrow(/must come before/);
    expect(calls).toBe(1);
  });

  it('gives the same stream for the same seed', () => {
    // given
    const water = layStreams({ tributaries: { min: 1, max: 1 } });

    // when
    const first = pipeline(base, [water], { random: mulberry32(8) });
    const second = pipeline(base, [water], { random: mulberry32(8) });

    // then
    expect(first.grid.toString()).toBe(second.grid.toString());
  });

  it.each([
    ['windiness', { windiness: 2 }],
    ['streams.width', { width: { min: 0, max: 1 } }],
    ['shallowTile', { shallowTile: 256 }],
    ['deepTile', { deepTile: 256 }],
    ['layStreams.clearance', { clearance: -1 }],
    ['layStreams.falloff', { falloff: 0.5 }],
  ])('throws a RangeError at once for a bad %s', (_name, options) => {
    // given
    const bad = options;

    // when
    const call = () => layStreams(bad);

    // then
    expect(call).toThrow(RangeError);
  });

  describe('with a shore', () => {
    const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);
    const wide = { width: { min: 3, max: 3 } };

    /** Lays a shore, then streams, and also returns the sea and the map as it was before the streams. */
    function layBoth(
      seed: number,
      shoreOptions: LayShoreOptions,
      streamOptions: LayStreamsOptions,
    ) {
      let before = '';
      const result = pipeline(
        base,
        [layShore(shoreOptions), layStreams(streamOptions)],
        {
          random: mulberry32(seed),
          onStep: (name, { grid }) => {
            if (name === 'layShore') {
              before = grid.toString();
            }
          },
        },
      );
      const { shore } = result;
      const sea = rebuildSea(shore, 60, 40);
      return {
        ...result,
        before: before.replaceAll('\n', ''),
        isSea: ({ x, y }: Point) => sea[y * 60 + x] === 1,
      };
    }

    it('ends the main stream at the first tile of the sea it meets', () => {
      // given
      const angle = { angle: 0 };

      // when
      const maps = SEEDS.map((seed) => layBoth(seed, angle, angle));

      // then
      for (const { streams, shore, isSea } of maps) {
        const points = streams[0]?.points ?? [];
        expect(points.findIndex(isSea)).toBe(points.length - 1);
        expect(shore.coast).toContainEqual(points.at(-1));
      }
    });

    it.each([0, 180, 'random'] as const)(
      'never lets water come out of the sea (angle %s)',
      (angle) => {
        // given
        const shore = { windiness: 1 };

        // when
        const maps = SEEDS.map((seed) => layBoth(seed, shore, { angle }));

        // then
        for (const { streams, isSea } of maps) {
          for (const { points } of streams) {
            expect(points.slice(0, -1).some(isSea)).toBe(false);
          }
        }
      },
    );

    /** The tiles of the sea that the streams changed, as what each was and is. */
    function changesOfSea({
      grid,
      before,
      isSea,
    }: ReturnType<typeof layBoth>): string[] {
      const after = Array.from(grid.toString().replaceAll('\n', ''));
      return after.flatMap((tile, at) =>
        isSea({ x: at % 60, y: Math.floor(at / 60) }) && tile !== before[at]
          ? [`${before[at] ?? ''}${tile}`]
          : [],
      );
    }

    /** Whether deep water runs unbroken from the last tile on land of the main stream to the deep sea. */
    function reachesDeepSea({
      grid,
      streams,
      before,
      isSea,
    }: ReturnType<typeof layBoth>): boolean {
      const pending = streams[0]?.points.slice(-2, -1) ?? [];
      const seen = new Set<number>();
      for (let tile = pending.pop(); tile; tile = pending.pop()) {
        const { x, y } = tile;
        const at = y * 60 + x;
        if (seen.has(at) || grid.get(x, y) !== Tile.DeepWater) {
          continue;
        }
        if (isSea(tile) && before[at] === '≈') {
          return true;
        }
        seen.add(at);
        pending.push(
          { x: x + 1, y },
          { x: x - 1, y },
          { x, y: y + 1 },
          { x, y: y - 1 },
        );
      }
      return false;
    }

    it.each([
      ['a stream', wide],
      ['an estuary', { width: { min: 1, max: 3 }, estuary: {} }],
    ])('joins the deep water of %s to that of the sea', (_name, options) => {
      // given
      const shore = { angle: 0, windiness: 1 };

      // when
      const maps = SEEDS.map((seed) =>
        layBoth(seed, shore, { angle: 0, ...options }),
      );

      // then
      expect(maps.filter((map) => !reachesDeepSea(map))).toEqual([]);
    });

    it('never lets a stream touch the sea and run on, to loop round to it again', () => {
      // given
      const river = { angle: 0, width: { min: 4, max: 6 }, delta: {} };

      for (const seed of [...SEEDS, 429]) {
        // when
        const { streams, isSea } = layBoth(seed, { angle: 'random' }, river);

        // then
        streams.forEach(({ points, width }, index) => {
          if (index > 0 && !isSea(points.at(-1) as Point)) {
            return;
          }
          const reach = Math.floor(width / 2) + 1;
          const touches = ({ x, y }: Point) => {
            for (let ny = y - reach; ny <= y + reach; ++ny) {
              for (let nx = x - reach; nx <= x + reach; ++nx) {
                if (nx >= 0 && nx < 60 && isSea({ x: nx, y: ny })) {
                  return true;
                }
              }
            }
            return false;
          };
          const first = points.findIndex(touches);
          // it bends into the sea from there, or never comes there at all
          const rest = first === -1 ? 0 : points.length - 1 - first;
          expect(rest).toBeLessThanOrEqual(3 * (reach + 1));
        });
      }
    });

    it('changes nothing else in the sea', () => {
      // given
      const shore = { windiness: 1 };

      // when
      const maps = SEEDS.map((seed) =>
        layBoth(seed, shore, { ...wide, estuary: {}, delta: {} }),
      );

      // then
      expect(new Set(maps.flatMap(changesOfSea))).toEqual(new Set(['~≈']));
    });

    it.each<[string, LayShoreOptions, LayStreamsOptions]>([
      ['the stream is all shallow', {}, { width: { min: 2, max: 2 } }],
      ['the sea is all shallow', { shoreWidth: { min: 60, max: 60 } }, wide],
      ['the sea has another deep tile', { deepTile: 200 }, wide],
    ])('leaves the sea as it was when %s', (_name, shore, stream) => {
      // given
      const angle = { angle: 0 };

      // when
      const map = layBoth(1, { ...angle, ...shore }, { ...angle, ...stream });

      // then
      expect(changesOfSea(map)).toEqual([]);
    });

    it('cuts the mouth across the sand', () => {
      // given
      const shore = {
        angle: 0,
        windiness: 0,
        sandWidth: { min: 4, max: 4 },
      };
      const stream = { angle: 0, windiness: 0, ...wide };

      // when
      const { grid, streams } = layBoth(1, shore, stream);

      // then
      const mouth = streams[0]?.points.at(-1) as Point;
      expect(grid.get(mouth.x - 1, mouth.y)).toBe(Tile.DeepWater);
      expect(grid.get(mouth.x - 1, mouth.y - 1)).toBe(Tile.ShallowWater);
      expect(grid.get(mouth.x - 1, mouth.y + 2)).toBe(Tile.Sand);
    });

    it('keeps the tributaries off the sea', () => {
      // given
      const options = { tributaries: { min: 3, max: 3 } };

      // when
      const maps = SEEDS.map((seed) => layBoth(seed, {}, options));

      // then
      const tributaries = maps.flatMap(({ streams, isSea }) =>
        streams.slice(1).map(({ points }) => ({ points, isSea })),
      );
      expect(tributaries.length).toBeGreaterThan(SEEDS.length);
      for (const { points, isSea } of tributaries) {
        expect(points.some(isSea)).toBe(false);
      }
    });

    it('raises springs on land', () => {
      // given
      const shore = { angle: 0, reach: { min: 0.7, max: 0.7 } };

      // when
      const maps = SEEDS.map((seed) =>
        layBoth(seed, shore, { angle: 0, spring: true }),
      );

      // then
      for (const { streams, isSea } of maps) {
        expect(isSea(streams[0]?.points[0] as Point)).toBe(false);
      }
    });

    it.each([
      ['a plain mouth', {}],
      ['an estuary', { estuary: {} }],
      ['a delta', { delta: {} }],
      ['an estuary and a delta', { estuary: {}, delta: {} }],
    ])('tells later steps the water it laid, with %s', (_name, mouth) => {
      // given
      const options = { ...wide, tributaries: { min: 2, max: 2 }, ...mouth };

      // when
      const maps = SEEDS.map((seed) => layBoth(seed, {}, options));

      // then
      for (const { grid, streams, shore, isSea } of maps) {
        const { water } = rebuildStreamMap(
          streams,
          60,
          40,
          rebuildSea(shore, 60, 40),
        );
        const laid = Array.from(water, (_, at) => {
          const tile = { x: at % 60, y: Math.floor(at / 60) };
          const there = grid.get(tile.x, tile.y);
          return !isSea(tile) &&
            (there === Tile.ShallowWater || there === Tile.DeepWater)
            ? 1
            : 0;
        });
        expect([...water]).toEqual(laid);
      }
    });

    describe('with an estuary', () => {
      const EVEN = {
        length: { min: 12, max: 12 },
        width: { min: 9, max: 9 },
      };

      it('widens the stream to the width of the estuary at its mouth', () => {
        // given
        const options = { angle: 0, ...wide, estuary: EVEN };

        // when
        const { streams } = layBoth(1, { angle: 0 }, options);

        // then
        const { width, widths, points } = streams[0] ?? {};
        expect(width).toBe(3);
        expect(widths).toHaveLength(points?.length ?? 0);
        expect(widths?.slice(0, -12).every((tiles) => tiles === 3)).toBe(true);
        expect(widths?.at(-1)).toBe(9);
      });

      it('opens the banks at the mouth, deep in the middle', () => {
        // given
        const shore = {
          angle: 0,
          windiness: 0,
          sandWidth: { min: 2, max: 2 },
        };
        const options = { angle: 0, windiness: 0, ...wide, estuary: EVEN };

        // when
        const { grid, streams } = layBoth(1, shore, options);

        // then
        const mouth = streams[0]?.points.at(-1) as Point;
        const column = Array.from({ length: 11 }, (_, i) =>
          grid.get(mouth.x - 1, mouth.y - 5 + i),
        );
        expect(column).toEqual([
          Tile.Sand,
          Tile.ShallowWater,
          ...Array.from({ length: 7 }, () => Tile.DeepWater),
          Tile.ShallowWater,
          Tile.Sand,
        ]);
      });

      it('never narrows a stream that is wider than the estuary', () => {
        // given
        const estuary = { width: { min: 2, max: 2 } };

        // when
        const { streams } = layBoth(
          1,
          { angle: 0 },
          {
            angle: 0,
            width: { min: 5, max: 5 },
            estuary,
          },
        );

        // then
        expect(new Set(streams[0]?.widths)).toEqual(new Set([5]));
      });

      it('gives no estuary to a stream that misses the sea', () => {
        // given
        const shore = { angle: 0, windiness: 0, reach: { min: 0.1, max: 0.1 } };
        const stream = { angle: 90, windiness: 0 };

        // when
        const plain = layBoth(1, shore, stream);
        const asked = layBoth(1, shore, { ...stream, estuary: {} });

        // then
        expect(asked.streams).toEqual(plain.streams);
        expect(asked.grid.toString()).toBe(plain.grid.toString());
      });

      it('changes nothing on a map without a sea', () => {
        // given
        const tributaries = { min: 1, max: 1 };

        // when
        const [plain, asked] = [undefined, {}].map((estuary) =>
          pipeline(base, [layStreams({ tributaries, estuary })], {
            random: mulberry32(4),
          }),
        );

        // then
        expect(asked?.grid.toString()).toBe(plain?.grid.toString());
      });

      it('widens the main stream alone', () => {
        // given
        const options = { tributaries: { min: 2, max: 2 }, estuary: {} };

        // when
        const maps = SEEDS.map((seed) =>
          layBoth(seed, { angle: 0 }, { angle: 0, ...options }),
        );

        // then
        for (const { streams } of maps) {
          expect(streams[0]?.widths).toBeDefined();
          expect(streams.slice(1).some(({ widths }) => widths)).toBe(false);
        }
      });
    });

    describe('with a delta', () => {
      const THREE = { branches: { min: 3, max: 3 } };
      const river = { angle: 0, width: { min: 5, max: 5 }, delta: THREE };
      const layAll = (options: LayStreamsOptions) =>
        SEEDS.map((seed) => layBoth(seed, { angle: 0 }, options));

      it('splits the stream into distributaries that run to the sea', () => {
        // given
        const options = river;

        // when
        const maps = layAll(options);

        // then
        const split = maps.filter(({ streams }) => streams.length > 1);
        expect(split.length).toBeGreaterThan(SEEDS.length * 0.8);
        for (const { streams, isSea } of split) {
          const [main, ...distributaries] = streams;
          for (const { kind, points } of distributaries) {
            expect(kind).toBe('branch');
            expect(main?.points).toContainEqual(points[0]);
            expect(points.findIndex(isSea)).toBe(points.length - 1);
          }
        }
      });

      it('makes no more mouths than it is asked for', () => {
        // given
        const options = river;

        // when
        const maps = layAll(options);

        // then
        const mouths = maps.map(({ streams }) => streams.length);
        expect(Math.max(...mouths)).toBe(3);
      });

      it('makes every branch narrower than the stream', () => {
        // given
        const options = river;

        // when
        const maps = layAll(options);

        // then
        for (const { streams } of maps) {
          const [main, ...distributaries] = streams;
          for (const { width } of distributaries) {
            expect(width).toBe(2);
            expect(main?.widths?.[0]).toBe(5);
            expect(main?.widths?.at(-1)).toBe(2);
          }
        }
      });

      it('keeps land between the mouths', () => {
        // given
        const options = river;

        // when
        const maps = layAll(options);

        // then
        for (const { streams } of maps) {
          const mouths = streams.map(({ points }) => points.at(-1) as Point);
          const gaps = mouths.flatMap((one, i) =>
            mouths
              .slice(i + 1)
              .map((other) =>
                Math.max(Math.abs(one.x - other.x), Math.abs(one.y - other.y)),
              ),
          );
          expect(gaps.every((gap) => gap >= 5)).toBe(true);
        }
      });

      it('widens into the estuary first, then splits', () => {
        // given
        const options = {
          ...river,
          width: { min: 2, max: 2 },
          estuary: { width: { min: 8, max: 8 } },
        };

        // when
        const maps = layAll(options);

        // then
        const split = maps.filter(({ streams }) => streams.length > 1);
        expect(split.length).toBeGreaterThan(0);
        for (const { streams } of split) {
          const widths = streams[0]?.widths ?? [];
          expect(widths[0]).toBe(2);
          expect(Math.max(...widths)).toBe(8);
          expect(widths.at(-1)).toBe(4);
        }
      });

      it('leaves the stream whole with a single branch', () => {
        // given
        const delta = { branches: { min: 1, max: 1 } };

        // when
        const { streams } = layBoth(1, { angle: 0 }, { ...river, delta });

        // then
        expect(streams).toHaveLength(1);
        expect(streams[0]?.widths).toBeUndefined();
      });

      it('keeps the tributaries off the delta', () => {
        // given
        const options = { ...river, tributaries: { min: 2, max: 2 } };

        // when
        const maps = layAll(options);

        // then
        for (const { streams, isSea } of maps) {
          const ends = (points: Point[]) => isSea(points.at(-1) as Point);
          const branches = streams.slice(1);
          const delta = branches
            .filter(({ points }) => ends(points))
            .flatMap(({ points }) => points);
          for (const { points } of branches) {
            if (!ends(points)) {
              const touching = points.filter(({ x, y }) =>
                delta.some((tile) => tile.x === x && tile.y === y),
              );
              expect(touching).toEqual([]);
            }
          }
        }
      });

      it('changes nothing on a map without a sea', () => {
        // given
        const tributaries = { min: 1, max: 1 };

        // when
        const [plain, asked] = [undefined, {}].map((delta) =>
          pipeline(base, [layStreams({ tributaries, delta })], {
            random: mulberry32(4),
          }),
        );

        // then
        expect(asked?.grid.toString()).toBe(plain?.grid.toString());
      });
    });
  });
});
