import { randomInt } from '../core/random-int';
import type { Random } from '../core/random';
import type { Range } from '../core/range';
import type { SpotRow } from '../planting/spot-row';
import type { PathGround } from './path-ground';
import { walkTiles } from './walk-tiles';

/** The four steps along edges. */
const SIDES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

/** The settings of `findRoadRows`: see `PlaceGravesOptions`. */
export interface RoadRowSettings {
  gap: number;
  passage: number;
  double: number;
  rows: Range;
}

/**
 * The rows of graves along the roads of a map without blocks: the tiles at one
 * distance from a side of a road are a row, and each side has as many as `rows`
 * draws. The places of a row lie behind those of the row before it, as far as
 * the bends allow, and at least `gap` tiles of the row apart. Every place has a road or
 * a passage along one of its edges: where the rows of two roads meet, those
 * that have none get no graves.
 */
export function findRoadRows(
  ground: PathGround,
  width: number,
  random: Random,
  settings: RoadRowSettings,
): SpotRow[] {
  const { distance, side, along, sides } = ground;
  const { passage, rows } = settings;
  const step = settings.gap + 1;
  const height = distance.length / width;
  const plans = Array.from({ length: sides }, () => {
    const pair = random() < settings.double ? 2 : 1;
    const count = randomInt(random, rows.min, rows.max);
    // how far from the road the last row lies
    const depth =
      count === 0
        ? 0
        : Math.floor((count - 1) / pair) * (pair + passage) +
          ((count - 1) % pair) +
          1;
    return { pair, depth };
  });

  const around = (at: number, steps: readonly (readonly [number, number])[]) =>
    steps.flatMap(([dx, dy]) => {
      const [x, y] = [(at % width) + dx, Math.floor(at / width) + dy];
      return x >= 0 && x < width && y >= 0 && y < height ? [y * width + x] : [];
    });
  /** Whether a tile is in a row, and not in a passage; the pattern goes on behind the last row. */
  const isRow = (at: number) => {
    const plan = plans[side[at] ?? -1];
    return (
      plan !== undefined &&
      ((distance[at] ?? 0) - 1) % (plan.pair + passage) < plan.pair
    );
  };
  const isReached = (at: number) =>
    around(at, SIDES).some(
      (beside) => (distance[beside] ?? -1) >= 0 && !isRow(beside),
    );

  // the tiles of every row, by its side and its distance
  const lines = new Map<string, number[]>();
  for (let at = 0; at < distance.length; ++at) {
    const plan = plans[side[at] ?? -1];
    const far = distance[at] ?? 0;
    if (plan && far <= plan.depth && isRow(at)) {
      const key = [side[at], far].join();
      const line = lines.get(key);
      if (line) {
        line.push(at);
      } else {
        lines.set(key, [at]);
      }
    }
  }

  const placed = new Set<number>();
  return [...lines.values()]
    .flatMap((line) => walkTiles(line, width))
    .map((tiles) => {
      let last = -step;
      return {
        tiles,
        places: tiles.map((at, index) => {
          const isDue =
            index - last >= step &&
            // straight behind the places nearer to the road, or, where a bend
            // has pulled those apart, once there is room for two
            ((along[at] ?? 0) % step === 0 || index - last >= 2 * step);
          const isPlace =
            isDue &&
            isReached(at) &&
            // a row that bends back on itself
            !around(at, SIDES).some(
              (beside) =>
                placed.has(beside) &&
                side[beside] === side[at] &&
                distance[beside] === distance[at],
            );
          if (isPlace) {
            placed.add(at);
            last = index;
          }
          return isPlace;
        }),
        from: 0,
        to: tiles.length,
      };
    });
}
