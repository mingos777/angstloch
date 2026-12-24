import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import type { TileValue } from '../core/tile-value';
import { isFree } from '../pipeline/is-free';
import type { MapState } from '../pipeline/map-state';
import { Reserve } from '../pipeline/reserve';
import { stampTile } from '../pipeline/stamp-tile';

/** The four steps along edges. */
const SIDES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

/** The eight tiles round a tile, in a ring from the one above it. */
const RING = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
] as const;

/** The settings of `plantAvenue`. */
export interface PlantSettings {
  tile: TileValue;
  on: 'verge' | 'road';
  /** How far a spot on the verge must be from every road. */
  offset: number;
  /** With `on: 'road'`, how wide the road must be at a tree. */
  minWidth: number;
  /** Whether a tree may touch another, as in an unbroken row. */
  touching: boolean;
}

/**
 * Plants the trees of one side of a road on the `spots` that take one, and
 * marks them in `planted`, which holds those of every avenue so far. Returns
 * the tiles it planted.
 *
 * On the verge a spot must be free ground, no nearer to any road than the row
 * is to its own. On the road it must be an unreserved road tile with
 * something other than road beside it, so that no tree stands in the mouth of
 * a side street, where the road is `minWidth` wide, and the road tiles round
 * it must stay joined without it, so that a road is never cut. Either way no
 * tree stands within 2 tiles straight in front of a door, an opening or a
 * gate, nor in an opening of a hedge (`blocksOpening`), nor, unless `touching`,
 * right beside another tree of an avenue.
 */
export function plantAvenue(
  state: MapState,
  spots: readonly Point[],
  distance: Uint8Array,
  planted: Uint8Array,
  settings: PlantSettings,
  blocksOpening: (tile: Point) => boolean,
): Point[] {
  const { grid, reserved } = state;
  const { width } = grid;
  const { tile, on, offset, minWidth, touching } = settings;
  const isPlanted = (x: number, y: number) =>
    grid.inBounds(x, y) && planted[y * width + x] === 1;
  const isRoad = (x: number, y: number) =>
    grid.inBounds(x, y) && distance[y * width + x] === 0;
  /** Whether a tile of road may be walked: road without a tree, or a bridge. */
  const isWay = (x: number, y: number) =>
    (isRoad(x, y) && !isPlanted(x, y)) || grid.get(x, y) === Tile.Bridge;

  /** How many road tiles run through a tile in a straight line, itself included. */
  const run = ({ x, y }: Point, dx: number, dy: number) => {
    let tiles = 1;
    for (const way of [1, -1]) {
      for (let i = way; isRoad(x + i * dx, y + i * dy); i += way) {
        ++tiles;
      }
    }
    return tiles;
  };
  /** Whether the road has room for a tree: at its edge, and wide enough there both across and down. */
  const hasRoom = (spot: Point) =>
    SIDES.some(
      ([dx, dy]) =>
        !isRoad(spot.x + dx, spot.y + dy) &&
        grid.get(spot.x + dx, spot.y + dy) !== Tile.Bridge,
    ) &&
    run(spot, 1, 0) >= minWidth &&
    run(spot, 0, 1) >= minWidth;
  /** Whether the ways beside the tile stay joined round it: the runs of the ring that hold one are one at most. */
  const keepsWay = ({ x, y }: Point) => {
    const way = RING.map(([dx, dy]) => isWay(x + dx, y + dy));
    let runs = 0;
    for (let i = 0; i < way.length; ++i) {
      if (!way[i] || way[(i + 7) % 8]) {
        continue;
      }
      // a run of a corner alone touches the tile along no edge
      for (let j = i; way[j % 8]; ++j) {
        if (j % 2 === 0) {
          ++runs;
          break;
        }
      }
    }
    return runs <= 1;
  };

  const trees: Point[] = [];
  for (const spot of spots) {
    const { x, y } = spot;
    if (!grid.inBounds(x, y) || isPlanted(x, y)) {
      continue;
    }
    const at = y * width + x;
    const fits =
      on === 'verge'
        ? isFree(state, x, y) && (distance[at] ?? 0) >= offset
        : isRoad(x, y) &&
          reserved[at] === Reserve.None &&
          hasRoom(spot) &&
          keepsWay(spot);
    const touches =
      !touching && RING.some(([dx, dy]) => isPlanted(x + dx, y + dy));
    if (fits && !touches && !blocksOpening(spot)) {
      stampTile(state, x, y, tile);
      planted[at] = 1;
      trees.push({ x, y });
    }
  }
  return trees;
}
