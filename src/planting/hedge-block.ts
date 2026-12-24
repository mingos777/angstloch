import type { Area } from '../core/area';
import { pickRandom } from '../core/pick-random';
import type { Point } from '../core/point';
import { randomInt } from '../core/random-int';
import type { Random } from '../core/random';
import type { Range } from '../core/range';
import { shuffle } from '../core/shuffle';
import { Tile } from '../core/tile';
import type { TileValue } from '../core/tile-value';
import { isFree } from '../pipeline/is-free';
import type { MapState } from '../pipeline/map-state';
import { Reserve } from '../pipeline/reserve';
import { stampTile } from '../pipeline/stamp-tile';
import type { Avenue } from './avenue';
import { createOpeningCheck } from './create-opening-check';
import { findTreeLine } from './find-tree-line';
import type { Hedge } from './hedge';

/** The shortest side of a block that has room for a hedge round it, with ground inside. */
const MIN_BLOCK = 4;

/** The fewest tiles across a section that a hedge cuts off. */
const MIN_SECTION = 3;

/** The settings of `hedgeBlock`. */
export interface HedgeSettings {
  around: number;
  openings: Range;
  openingWidth: Range;
  split: number;
  avenues: 'behind' | 'join';
  tile: TileValue;
}

/** One side of a block: its tiles in order, and the way out of the block there. */
interface Edge {
  tiles: Point[];
  out: Point;
}

/** A side of the hedge round a block: how many tiles it stands in from the block's own edge as well. */
interface HedgeEdge extends Edge {
  inset: number;
}

/**
 * Lays the hedges of one block, by chance, and returns them, or nothing when
 * it gets none. `hedged` marks the tiles of the hedges of every block so far.
 *
 * The hedge round a block stands on its outermost tiles, on every side but
 * one that is closed already, against a wall, something reserved that is no
 * road, or the edge of the map. Where the hedge of the next block runs right beside it, that one
 * serves both. A side where trees of `avenues` stand has its hedge behind
 * them, or on their line. The hedge across it runs over its longer side, near the
 * middle, clear of the openings of the other. Hedges take free tiles only,
 * and none right in front of a door or a gate.
 */
export function hedgeBlock(
  state: MapState,
  random: Random,
  block: Area,
  settings: HedgeSettings,
  hedged: Uint8Array,
  avenues: readonly Avenue[] = [],
): Hedge | undefined {
  const { grid, reserved } = state;
  const { width } = grid;
  const blocksOpening = createOpeningCheck(state, 1);
  const free = ({ x, y }: Point) => isFree(state, x, y);
  const beside = ({ x, y }: Point, { x: dx, y: dy }: Point): Point => ({
    x: x + dx,
    y: y + dy,
  });
  const isHedged = ({ x, y }: Point) =>
    grid.inBounds(x, y) && hedged[y * width + x] === 1;
  const isClosed = ({ x, y }: Point) =>
    !grid.inBounds(x, y) ||
    grid.get(x, y) === Tile.Wall ||
    // a square is reserved, but as open as a street
    (reserved[y * width + x] !== Reserve.None && grid.get(x, y) !== Tile.Road);

  /** Whether nothing but free ground, `inset` tiles of it, lies between a tile and the street. */
  const leadsOut = (tile: Point, { x: dx, y: dy }: Point, inset: number) => {
    let next = beside(tile, { x: dx, y: dy });
    for (let i = 0; i < inset; ++i) {
      if (!free(next)) {
        return false;
      }
      next = beside(next, { x: dx, y: dy });
    }
    return isStreet(state, next);
  };

  const wantsAround = random() < settings.around;
  const wantsSplit = random() < settings.split;

  // the ground the hedges keep to, in from the trees of the avenues
  const sides = edgesOf(block);
  const insets = sides.map((_, index) => {
    const line = findTreeLine(block, index, avenues);
    return line === undefined
      ? 0
      : line + (settings.avenues === 'behind' ? 1 : 0);
  });
  const [top = 0, right = 0, bottom = 0, left = 0] = insets;
  const plot: Area = {
    x: block.x + left,
    y: block.y + top,
    width: block.width - left - right,
    height: block.height - top - bottom,
  };

  // the hedge round it: its sides, and its openings before anything is laid
  const edges =
    wantsAround && Math.min(plot.width, plot.height) >= MIN_BLOCK
      ? edgesOf(plot).flatMap((edge, index): HedgeEdge[] => {
          const { tiles, out } = sides[index] ?? edge;
          return tiles.some((tile) => !isClosed(beside(tile, out)))
            ? [{ ...edge, inset: insets[index] ?? 0 }]
            : [];
        })
      : [];
  const openings: Area[] = [];
  const wanted =
    edges.length > 0
      ? randomInt(random, settings.openings.min, settings.openings.max)
      : 0;
  for (let k = 0; k < wanted; ++k) {
    const opening = pickOpening(
      random,
      edges.map(({ tiles, out, inset }) =>
        tiles.map(
          (tile, index) =>
            // never at a corner, and with a street outside and ground inside
            index > 0 &&
            index < tiles.length - 1 &&
            leadsOut(tile, out, inset) &&
            free(tile) &&
            free(beside(tile, { x: -out.x, y: -out.y })) &&
            !openings.some((other) => touches(other, tile)),
        ),
      ),
      edges.map(({ tiles }) => tiles),
      settings.openingWidth,
    );
    if (!opening) {
      break;
    }
    openings.push(opening);
  }
  const around = openings.length > 0;

  const lay = (tile: Point) => {
    if (free(tile) && !blocksOpening(tile)) {
      stampTile(state, tile.x, tile.y, settings.tile);
      hedged[tile.y * width + tile.x] = 1;
    }
  };
  const line: Point[] = [];
  let ground = plot;
  if (around) {
    // told before any is laid, so that the sides do not take each other for
    // the hedge of the next block
    const wantedTiles = edges.flatMap(({ tiles, out }) =>
      tiles.filter(
        (tile, index) =>
          !openings.some((opening) => contains(opening, tile)) &&
          // the hedge of the next block serves here, but at its ends, where
          // the two would meet at a corner alone
          !(
            index > 0 &&
            index < tiles.length - 1 &&
            tiles
              .slice(index - 1, index + 2)
              .every((near) => isHedged(beside(near, out)))
          ),
      ),
    );
    wantedTiles.forEach(lay);
    line.push(...wantedTiles);
    ground = shrink(plot, edges);
  }

  const cut = wantsSplit
    ? planCut(random, ground, openings, settings.openingWidth, free)
    : undefined;
  if (cut) {
    const across = cut.line.filter((tile) => !contains(cut.opening, tile));
    across.forEach(lay);
    line.push(...across);
  }
  if (!around && !cut) {
    return undefined;
  }
  return {
    block,
    around,
    // a corner is on two sides
    tiles: line.filter(
      (tile, index) =>
        !free(tile) &&
        line.findIndex(({ x, y }) => x === tile.x && y === tile.y) === index,
    ),
    sections: cut ? cut.sections : [ground],
    openings,
    ...(cut && { splitOpening: cut.opening }),
  };
}

/** The four sides of an area, from the top clockwise. */
function edgesOf({ x, y, width, height }: Area): Edge[] {
  const row = (at: number) =>
    Array.from({ length: width }, (_, i) => ({ x: x + i, y: at }));
  const column = (at: number) =>
    Array.from({ length: height }, (_, i) => ({ x: at, y: y + i }));
  return [
    { tiles: row(y), out: { x: 0, y: -1 } },
    { tiles: column(x + width - 1), out: { x: 1, y: 0 } },
    { tiles: row(y + height - 1), out: { x: 0, y: 1 } },
    { tiles: column(x), out: { x: -1, y: 0 } },
  ];
}

/** The area without the sides that have a hedge. */
function shrink(area: Area, edges: readonly Edge[]): Area {
  const has = (x: number, y: number) =>
    edges.some(({ out }) => out.x === x && out.y === y) ? 1 : 0;
  const [left, top] = [has(-1, 0), has(0, -1)];
  return {
    x: area.x + left,
    y: area.y + top,
    width: area.width - left - has(1, 0),
    height: area.height - top - has(0, 1),
  };
}

/**
 * Picks an opening on one of the `lines` of tiles, every spot as likely: a
 * run of tiles that all `fit`, as wide as drawn from `width`, or narrower
 * when there is none, and nothing when not even one of `width.min` is there.
 */
function pickOpening(
  random: Random,
  fit: readonly boolean[][],
  lines: readonly Point[][],
  width: Range,
): Area | undefined {
  for (
    let wide = randomInt(random, width.min, width.max);
    wide >= width.min;
    --wide
  ) {
    const spots: Area[] = lines.flatMap((tiles, line) =>
      tiles.flatMap((first, index) => {
        const last = tiles[index + wide - 1];
        const fits = fit[line]?.slice(index, index + wide) ?? [];
        return last && fits.every(Boolean)
          ? [
              {
                x: first.x,
                y: first.y,
                width: last.x - first.x + 1,
                height: last.y - first.y + 1,
              },
            ]
          : [];
      }),
    );
    if (spots.length > 0) {
      return pickRandom(random, spots);
    }
  }
  return undefined;
}

/** Plans the hedge across `ground`, over its longer side, where it ends at no opening and has room for one of its own: within a quarter of the room there from the middle, or else as near to it as it goes; nothing when there is no such place. */
function planCut(
  random: Random,
  ground: Area,
  openings: readonly Area[],
  width: Range,
  free: (tile: Point) => boolean,
): { line: Point[]; opening: Area; sections: [Area, Area] } | undefined {
  const down = ground.width >= ground.height;
  const [start, long, side, across] = down
    ? [ground.x, ground.width, ground.y, ground.height]
    : [ground.y, ground.height, ground.x, ground.width];
  const room = long - 1 - 2 * MIN_SECTION;
  if (room < 0) {
    return undefined;
  }
  const middle = start + MIN_SECTION + Math.floor(room / 2);
  const drift = Math.floor(room / 4);
  const first = start + MIN_SECTION;
  // those near the middle in random order, then the rest, nearest first
  const places = Array.from({ length: room + 1 }, (_, i) => first + i);
  const from = (at: number) => Math.abs(at - middle);
  const ordered = [
    ...shuffle(
      random,
      places.filter((at) => from(at) <= drift),
    ),
    ...places
      .filter((at) => from(at) > drift)
      .sort((a, b) => from(a) - from(b)),
  ];
  for (const at of ordered) {
    const tile = (along: number, to: number): Point =>
      down ? { x: to, y: along } : { x: along, y: to };
    const line = Array.from({ length: across }, (_, i) => tile(side + i, at));
    // an end of the line right behind an opening would shut it
    const ends = [tile(side - 1, at), tile(side + across, at)];
    if (
      ends.some((end) => openings.some((opening) => contains(opening, end)))
    ) {
      continue;
    }
    const opening = pickOpening(
      random,
      [
        line.map(
          (spot, i) =>
            i > 0 &&
            i < across - 1 &&
            free(spot) &&
            free(tile(side + i, at - 1)) &&
            free(tile(side + i, at + 1)),
        ),
      ],
      [line],
      width,
    );
    if (opening) {
      const before = at - start;
      const after = long - before - 1;
      return {
        line,
        opening,
        sections: down
          ? [
              { ...ground, width: before },
              { ...ground, x: at + 1, width: after },
            ]
          : [
              { ...ground, height: before },
              { ...ground, y: at + 1, height: after },
            ],
      };
    }
  }
  return undefined;
}

const isStreet = (state: MapState, { x, y }: Point) =>
  state.grid.inBounds(x, y) && state.grid.get(x, y) === Tile.Road;

const contains = (area: Area, { x, y }: Point) =>
  x >= area.x &&
  y >= area.y &&
  x < area.x + area.width &&
  y < area.y + area.height;

/** Whether a tile is in an area or right beside it, diagonals included. */
const touches = (area: Area, tile: Point) =>
  contains(
    {
      x: area.x - 1,
      y: area.y - 1,
      width: area.width + 2,
      height: area.height + 2,
    },
    tile,
  );
