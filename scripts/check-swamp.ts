/**
 * Measures whether the deep water of swamps cuts the walkable land apart,
 * over many seeds, to tell whether `floodSwamp` needs fords. Run with
 * `npm run check:swamp`, and add flags after `--`:
 *
 * - `--from 1 --to 200`: the seeds to check (1 to 200 by default),
 * - `--seeds 6,9,14`: these seeds instead,
 * - `--size 80x50`: the size of the map (80 by 50 by default),
 * - `--deep-level -0.55`: the `deepLevel` of `floodSwamp` (its default when
 *   left out), to see how much deep water it takes to cut the land,
 * - `--octaves 3`: the `octaves` of `floodSwamp` (its default when left out),
 * - `--streams`: a stream through the swamp, with the defaults of
 *   `layStreams`, and footbridges across it, as `generateSwamp` lays them,
 * - `--show`: print the map of every seed whose land is cut, with the tiles
 *   outside the largest piece of land drawn as `x`.
 *
 * The swamp is `generateSwamp` with the defaults of its steps. Land is every
 * tile but deep water and wall: the shallows, the reeds and the mud can be
 * waded, and the trees, the bridges and the streams' banks are walked past
 * or over. A piece of land is large from `LARGE` tiles, the size from which
 * `layFootbridges` joins a piece, and a seed is cut when its land is in more
 * than one large piece. Both ways of walking are measured: `4-way`, along
 * edges only, and `8-way`, diagonals included, where a walker slips between
 * two pools that meet at a corner.
 *
 * Figures, per way of walking:
 *
 * - cut: the seeds whose land is in more than one large piece,
 * - apart: the share of the land outside the largest piece, the mean over
 *   all seeds and the most for one seed,
 * - islands: the pieces under `LARGE` tiles, the mean per seed.
 *
 * Also the mean share of the map that is deep water, and land.
 */
import { Tile, generateSwamp } from '../src';
import type { Grid, SwampOptions } from '../src';
import { mulberry32 } from '../src/test-helpers/mulberry32';

declare const process: { argv: string[] };

/** The smallest piece of land, in tiles, that counts as large, as `layFootbridges` joins it. */
const LARGE = 20;

const EDGES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const DIAGONALS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

function flag(name: string): string | undefined {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? undefined : process.argv[at + 1];
}

function seedList(): number[] {
  const listed = flag('seeds');
  if (listed !== undefined) {
    return listed.split(',').map(Number);
  }
  const from = Number(flag('from') ?? 1);
  const to = Number(flag('to') ?? 200);
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

function swampOptions(): Omit<SwampOptions, 'random'> {
  const [width = 80, height = 50] = (flag('size') ?? '80x50')
    .split('x')
    .map(Number);
  const deepLevel = flag('deep-level');
  const octaves = flag('octaves');
  return {
    width,
    height,
    swamp: {
      ...(deepLevel === undefined ? {} : { deepLevel: Number(deepLevel) }),
      ...(octaves === undefined ? {} : { octaves: Number(octaves) }),
    },
    ...(process.argv.includes('--streams') ? { streams: {} } : {}),
  };
}

function isLand(tile: Tile): boolean {
  return tile !== Tile.DeepWater && tile !== Tile.Wall;
}

/** The pieces of land, as a label per tile (-1 off land), and the size of each piece. */
function findPieces(
  grid: Grid,
  diagonal: boolean,
): { labels: Int32Array; sizes: number[] } {
  const { width, height } = grid;
  const labels = new Int32Array(width * height).fill(-1);
  const sizes: number[] = [];
  const moves = diagonal ? [...EDGES, ...DIAGONALS] : EDGES;
  for (let start = 0; start < labels.length; ++start) {
    const x0 = start % width;
    const y0 = Math.floor(start / width);
    if (labels[start] !== -1 || !isLand(grid.get(x0, y0))) {
      continue;
    }
    const label = sizes.length;
    labels[start] = label;
    const queue = [start];
    for (let head = 0; head < queue.length; ++head) {
      const at = queue[head] as number;
      const x = at % width;
      const y = Math.floor(at / width);
      for (const [dx, dy] of moves) {
        const nx = x + dx;
        const ny = y + dy;
        const next = ny * width + nx;
        if (
          grid.inBounds(nx, ny) &&
          labels[next] === -1 &&
          isLand(grid.get(nx, ny))
        ) {
          labels[next] = label;
          queue.push(next);
        }
      }
    }
    sizes.push(queue.length);
  }
  return { labels, sizes };
}

interface Walk {
  cut: boolean;
  /** The share of the land outside the largest piece. */
  apart: number;
  islands: number;
  labels: Int32Array;
  largest: number;
}

function measure(grid: Grid, diagonal: boolean): Walk {
  const { labels, sizes } = findPieces(grid, diagonal);
  const land = sizes.reduce((sum, size) => sum + size, 0);
  const most = Math.max(0, ...sizes);
  return {
    cut: sizes.filter((size) => size >= LARGE).length > 1,
    apart: land === 0 ? 0 : (land - most) / land,
    islands: sizes.filter((size) => size < LARGE).length,
    labels,
    largest: sizes.indexOf(most),
  };
}

/** The map, with the land outside the largest piece drawn as `x`. */
function draw(grid: Grid, walk: Walk): string {
  return grid
    .toString()
    .split('\n')
    .map((row, y) =>
      Array.from(row, (char, x) => {
        const label = walk.labels[y * grid.width + x] ?? -1;
        return label !== -1 && label !== walk.largest ? 'x' : char;
      }).join(''),
    )
    .join('\n');
}

const seeds = seedList();
const base = swampOptions();
const runs = seeds.map((seed) => {
  const { grid } = generateSwamp({ ...base, random: mulberry32(seed) });
  let deep = 0;
  let land = 0;
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      const tile = grid.get(x, y);
      deep += tile === Tile.DeepWater ? 1 : 0;
      land += isLand(tile) ? 1 : 0;
    }
  }
  const area = grid.width * grid.height;
  return {
    seed,
    grid,
    deep: deep / area,
    land: land / area,
    walks: { '4-way': measure(grid, false), '8-way': measure(grid, true) },
  };
});

const mean = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

console.log(
  `${String(seeds.length)} seeds, ${String(base.width)} by ${String(base.height)}${
    base.streams ? ', with a stream and footbridges' : ''
  }; deep water ${percent(mean(runs.map(({ deep }) => deep)))}, land ${percent(
    mean(runs.map(({ land }) => land)),
  )} of the map on average\n`,
);
for (const way of ['4-way', '8-way'] as const) {
  const walks = runs.map(({ seed, walks: all }) => ({ seed, ...all[way] }));
  const cut = walks.filter((walk) => walk.cut).map(({ seed }) => seed);
  const aparts = walks.map(({ apart }) => apart);
  console.log(
    `${way}: cut ${String(cut.length)}/${String(seeds.length)}, apart ${percent(
      mean(aparts),
    )} mean, ${percent(Math.max(0, ...aparts))} most, islands ${mean(
      walks.map(({ islands }) => islands),
    ).toFixed(1)} per seed`,
  );
  if (cut.length > 0) {
    console.log(`  ${cut.join(' ')}`);
  }
}
if (process.argv.includes('--show')) {
  for (const { seed, grid, walks } of runs) {
    if (walks['4-way'].cut) {
      console.log(
        `\nseed ${String(seed)}: ${percent(walks['4-way'].apart)} apart (4-way)`,
      );
      console.log(draw(grid, walks['4-way']));
    }
  }
}
