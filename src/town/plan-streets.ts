import type { Area } from '../core/area';
import { randomInt } from '../core/random-int';
import type { Random } from '../core/random';
import type { Range } from '../core/range';
import type { Street } from '../rooms/street';
import type { StreetEnd } from './street-end';
import type { TownSide } from '../rooms/town-side';

/** The settings of `planStreets`, the options of `layStreets` with their defaults. */
export interface StreetSettings {
  openSides: readonly TownSide[];
  mainWidth: Range;
  laneWidth: Range;
  blockDepth: Range;
  blockLength: number;
  irregularity: number;
}

/** The streets of a town as `planStreets` planned them, in the coordinates of its area. */
export interface StreetPlan {
  /** The main streets first, then the lanes, in the order they were cut. */
  streets: Street[];
  /** The blocks the streets leave, as rectangles. */
  blocks: Area[];
  /** Where the streets run off the open sides. */
  ends: StreetEnd[];
}

/** A gate of a town wall as `planStreets` sees it: the walled side of the plan it is in, where its first tile is along that side, and its width, in the coordinates of the plan. */
export interface PlanGate {
  side: TownSide;
  at: number;
  width: number;
}

/** What the streets are planned round: a square, and the walled sides of the plan, with their gates. */
export interface StreetLayout {
  /** The square the main streets lead to, if any. */
  square?: Area;
  /** The sides of the plan that are a town wall, which are never open. */
  walled: readonly TownSide[];
  /** The gates in the walled sides, each just beyond the edge of the plan. */
  gates: readonly PlanGate[];
  /** Whether a lane runs along the inside of every walled side. */
  wallStreet: boolean;
}

const NO_LAYOUT: StreetLayout = { walled: [], gates: [], wallStreet: false };

/** How a street is cut by `cut`. */
interface CutHow {
  /** The first street, which may meet an open side instead of a street, or nothing at all when `free`. */
  spine?: boolean;
  free?: boolean;
  /** A street at a fixed place and width, rather than a drawn one. */
  fixed?: { at: number; width: number };
  /** The end of the street, 0 for the start and 1 for the end, that is at a gate: it runs right to the edge there, and that end joins nothing. */
  entry?: 0 | 1;
}

/** The share of `irregularity` that is a lane's chance to end in a dead end. */
const DEAD_END_SHARE = 0.25;

/** What lies beyond an end of a street: another street, an open or a closed side of the area, or plain ground. */
type EndKind = 'street' | 'open' | 'closed' | 'ground';

/**
 * Plans the streets of a town on an area of `width` by `height` tiles. The
 * main streets come first: one from each pair of opposite open sides, the
 * first of them, the spine, across the whole area, and the other in each half
 * that has its open side, so the two halves meet the spine at T-junctions, in
 * line at `irregularity` 0. Then lanes cut what they leave, recursively, each
 * block across its longer side, until no block is deeper than
 * `blockDepth.max` and longer than `blockLength`, or a block has no room for
 * a lane that leaves both parts `blockDepth.min` deep. A lane must meet a
 * street at one end at least, so the streets are joined; it runs on to the
 * street, the open side or the ground at its other end, but stops short of a
 * closed side, and of a street, as a dead end, by chance. A street that
 * stops short leaves a gap of ground between the blocks it splits, which is in
 * no block.
 *
 * With a `square`, the main streets run from the open sides to the square
 * instead, in a pinwheel (see `squareStreets`), clockwise or, on the mirror
 * image, counterclockwise, picked at random.
 *
 * With walled sides, a side is never open, and a walled side with a gate
 * takes the place of an open side for the main streets: the spine and the
 * other main streets start at its first gate, and the pinwheel reaches the
 * wall there. With `wallStreet`, a lane runs along the inside of every
 * walled side first, which every gate opens onto. Every other gate gets a
 * main street of its own width straight in, to the street it meets, or
 * after a main street across its way when it would meet none (see
 * `joinGate`), or, when neither fits, once the lanes are cut, straight in
 * to the first street tile on its way, through the blocks.
 */
export function planStreets(
  width: number,
  height: number,
  random: Random,
  settings: StreetSettings,
  layout: StreetLayout = NO_LAYOUT,
): StreetPlan {
  const { square } = layout;
  if (!square || random() < 0.5) {
    return planOn(width, height, random, settings, layout);
  }
  // the pinwheel the other way round: planned on the mirror image
  const flip = (box: Area): Area => ({
    ...box,
    x: width - box.x - box.width,
  });
  const swap = (side: TownSide): TownSide =>
    side === 'left' ? 'right' : side === 'right' ? 'left' : side;
  const plan = planOn(
    width,
    height,
    random,
    { ...settings, openSides: settings.openSides.map(swap) },
    {
      ...layout,
      square: flip(square),
      walled: layout.walled.map(swap),
      gates: layout.gates.map((gate) => ({
        side: swap(gate.side),
        width: gate.width,
        at:
          gate.side === 'top' || gate.side === 'bottom'
            ? width - gate.at - gate.width
            : gate.at,
      })),
    },
  );
  return {
    streets: plan.streets.map((street) => ({
      ...street,
      area: flip(street.area),
    })),
    blocks: plan.blocks.map(flip),
    ends: plan.ends.map((end) => ({
      ...end,
      side: swap(end.side),
      x:
        end.side === 'top' || end.side === 'bottom'
          ? width - end.x - end.width
          : width - 1 - end.x,
    })),
  };
}

/** `planStreets`, with the pinwheel round the square, if there is one, always the same way round. */
function planOn(
  width: number,
  height: number,
  random: Random,
  settings: StreetSettings,
  layout: StreetLayout,
): StreetPlan {
  const { square, gates } = layout;
  const walled = new Set(layout.walled);
  const open = new Set(settings.openSides.filter((side) => !walled.has(side)));
  const mask = new Uint8Array(width * height);
  const streets: Street[] = [];
  const ends: StreetEnd[] = [];
  const minPart = settings.blockDepth.min;

  const isStreet = (x: number, y: number) => mask[y * width + x] === 1;

  /** What lies beyond the tiles, all on one side of a street's end. */
  const classify = (
    beyond: readonly [number, number][],
    side: TownSide,
  ): EndKind => {
    const [first] = beyond;
    if (!first) {
      return 'ground';
    }
    const [x, y] = first;
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return open.has(side) ? 'open' : 'closed';
    }
    return beyond.every(([bx, by]) => isStreet(bx, by)) ? 'street' : 'ground';
  };

  /**
   * Cuts a rectangle with a street across it, if one fits: `horizontal` for a
   * street that runs across its width. Returns the two parts, or nothing when
   * no street fits or it would meet no street, nor an open side when it is
   * the `spine`, the first street, which has none to meet.
   */
  const cut = (
    box: Area,
    horizontal: boolean,
    rank: Street['rank'],
    how: CutHow = {},
  ): Area[] | undefined => {
    const span = horizontal ? box.height : box.width;
    const base = horizontal ? box.y : box.x;
    let streetWidth: number;
    let at: number;
    if (how.fixed) {
      ({ at, width: streetWidth } = how.fixed);
      if (at < base || at + streetWidth > base + span) {
        return undefined;
      }
    } else {
      const widths = rank === 'main' ? settings.mainWidth : settings.laneWidth;
      streetWidth = Math.min(
        randomInt(random, widths.min, widths.max),
        span - 2 * minPart,
      );
      if (streetWidth < widths.min) {
        return undefined;
      }
      // jittered away from the middle by up to `irregularity` of the room there is
      const room = (span - streetWidth) / 2 - minPart;
      at = Math.min(
        base + span - minPart - streetWidth,
        Math.max(
          base + minPart,
          Math.round(
            base +
              (span - streetWidth) / 2 +
              (random() * 2 - 1) * settings.irregularity * room,
          ),
        ),
      );
    }

    // along the street: from `start` to `stop`, both inclusive
    let start = horizontal ? box.x : box.y;
    let stop = start + (horizontal ? box.width : box.height) - 1;
    /** What lies beyond each end of the street at `place`, if it joins as it must. */
    const endsAt = (place: number): [EndKind, EndKind] | undefined => {
      const across = Array.from({ length: streetWidth }, (_, i) => place + i);
      const beyond = (along: number): [number, number][] =>
        across.map((a) => (horizontal ? [along, a] : [a, along]));
      const found: [EndKind, EndKind] = [
        classify(beyond(start - 1), horizontal ? 'left' : 'top'),
        classify(beyond(stop + 1), horizontal ? 'right' : 'bottom'),
      ];
      // the end at a gate joins nothing and runs right to the edge
      const joining = found.filter((_, index) => index !== how.entry);
      const joins =
        how.free === true ||
        (how.spine === true && how.entry !== undefined) ||
        (how.spine === true
          ? joining.some((kind) => kind === 'street' || kind === 'open')
          : joining.includes('street'));
      return joins ? found : undefined;
    };
    // a drawn street that would join nothing tries the other places, nearest first
    const places = [at];
    if (!how.fixed) {
      const [low, high] = [base + minPart, base + span - minPart - streetWidth];
      for (let step = 1; at - step >= low || at + step <= high; ++step) {
        for (const place of [at - step, at + step]) {
          if (place >= low && place <= high) {
            places.push(place);
          }
        }
      }
    }
    let kinds: [EndKind, EndKind] | undefined;
    for (const place of places) {
      kinds = endsAt(place);
      if (kinds) {
        at = place;
        break;
      }
    }
    if (!kinds) {
      return undefined;
    }

    // a closed side, or by chance a street, is stopped short of
    const length = stop - start + 1;
    const gap = () => randomInt(random, 2, Math.max(2, Math.floor(length / 3)));
    const short: [number, number] = [
      kinds[0] === 'closed' && how.entry !== 0 ? gap() : 0,
      kinds[1] === 'closed' && how.entry !== 1 ? gap() : 0,
    ];
    if (
      how.entry === undefined &&
      rank === 'lane' &&
      kinds[0] === 'street' &&
      kinds[1] === 'street' &&
      random() < settings.irregularity * DEAD_END_SHARE
    ) {
      short[random() < 0.5 ? 0 : 1] = gap();
    }
    if (length - short[0] - short[1] < 2) {
      return undefined;
    }
    start += short[0];
    stop -= short[1];

    const area: Area = horizontal
      ? { x: start, y: at, width: stop - start + 1, height: streetWidth }
      : { x: at, y: start, width: streetWidth, height: stop - start + 1 };
    for (let y = area.y; y < area.y + area.height; ++y) {
      for (let x = area.x; x < area.x + area.width; ++x) {
        mask[y * width + x] = 1;
      }
    }
    streets.push({
      rank,
      orientation: horizontal ? 'horizontal' : 'vertical',
      width: streetWidth,
      area,
    });
    kinds.forEach((kind, index) => {
      if (kind === 'open' && short[index] === 0) {
        const side: TownSide = horizontal
          ? index === 0
            ? 'left'
            : 'right'
          : index === 0
            ? 'top'
            : 'bottom';
        const edge = index === 0 ? start : stop;
        ends.push({
          side,
          x: horizontal ? edge : at,
          y: horizontal ? at : edge,
          width: streetWidth,
        });
      }
    });

    const parts: Area[] = horizontal
      ? [
          { x: box.x, y: box.y, width: box.width, height: at - box.y },
          {
            x: box.x,
            y: at + streetWidth,
            width: box.width,
            height: box.y + box.height - at - streetWidth,
          },
        ]
      : [
          { x: box.x, y: box.y, width: at - box.x, height: box.height },
          {
            x: at + streetWidth,
            y: box.y,
            width: box.x + box.width - at - streetWidth,
            height: box.height,
          },
        ];
    return parts.filter((part) => part.width > 0 && part.height > 0);
  };

  /** Lays a main street from the open `side` to the square. */
  const layMain = (area: Area, side: TownSide) => {
    const horizontal = side === 'left' || side === 'right';
    for (let y = area.y; y < area.y + area.height; ++y) {
      for (let x = area.x; x < area.x + area.width; ++x) {
        mask[y * width + x] = 1;
      }
    }
    streets.push({
      rank: 'main',
      orientation: horizontal ? 'horizontal' : 'vertical',
      width: horizontal ? area.height : area.width,
      area,
    });
    if (open.has(side)) {
      ends.push({
        side,
        x: side === 'left' ? 0 : side === 'right' ? width - 1 : area.x,
        y: side === 'top' ? 0 : side === 'bottom' ? height - 1 : area.y,
        width: horizontal ? area.height : area.width,
      });
    }
  };

  /** Lays a street that is not cut from a block: a lane along a wall, or the way in from a gate. */
  const layStreet = (area: Area, rank: Street['rank'], horizontal: boolean) => {
    for (let y = area.y; y < area.y + area.height; ++y) {
      for (let x = area.x; x < area.x + area.width; ++x) {
        mask[y * width + x] = 1;
      }
    }
    streets.push({
      rank,
      orientation: horizontal ? 'horizontal' : 'vertical',
      width: horizontal ? area.height : area.width,
      area,
    });
  };

  // a lane along the inside of every walled side, which the gates open onto
  const region: Area = { x: 0, y: 0, width, height };
  if (layout.wallStreet) {
    const draw = () =>
      randomInt(random, settings.laneWidth.min, settings.laneWidth.max);
    const top = walled.has('top') ? draw() : 0;
    const bottom = walled.has('bottom') ? draw() : 0;
    if (top > 0) {
      layStreet({ x: 0, y: 0, width, height: top }, 'lane', true);
    }
    if (bottom > 0) {
      layStreet(
        { x: 0, y: height - bottom, width, height: bottom },
        'lane',
        true,
      );
    }
    const inner = height - top - bottom;
    const left = walled.has('left') ? draw() : 0;
    const right = walled.has('right') ? draw() : 0;
    if (left > 0 && inner > 0) {
      layStreet({ x: 0, y: top, width: left, height: inner }, 'lane', false);
    }
    if (right > 0 && inner > 0) {
      layStreet(
        { x: width - right, y: top, width: right, height: inner },
        'lane',
        false,
      );
    }
    Object.assign(region, {
      x: left,
      y: top,
      width: Math.max(0, width - left - right),
      height: Math.max(0, inner),
    });
  }

  const used = new Set<PlanGate>();
  const firstGate = (side: TownSide) =>
    gates.find((gate) => gate.side === side);
  const entries = {
    has: (side: TownSide) =>
      open.has(side) ||
      firstGate(side) !== undefined ||
      (layout.wallStreet && walled.has(side)),
    /** How to cut the main street from `side`: at its first gate, if it has one. */
    how: (side: TownSide): CutHow => {
      const gate = firstGate(side);
      return gate
        ? {
            fixed: { at: gate.at, width: gate.width },
            entry: side === 'top' || side === 'left' ? 0 : 1,
          }
        : {};
    },
    /** Marks the first gate of `side` as joined by a main street. */
    use: (side: TownSide) => {
      const gate = firstGate(side);
      if (gate) {
        used.add(gate);
      }
    },
  };

  const pending =
    region.width <= 0 || region.height <= 0
      ? []
      : square
        ? squareStreets(
            region,
            width,
            square,
            (side) => {
              if (open.has(side)) {
                return {};
              }
              // a gate along the side of the square leads straight to it
              const gate = firstGate(side);
              if (!gate) {
                // out to the lane along the wall, or short of a closed side
                return layout.wallStreet && walled.has(side)
                  ? {}
                  : { short: true };
              }
              const across = side === 'top' || side === 'bottom';
              const [start, length] = across
                ? [square.x, square.width]
                : [square.y, square.height];
              if (gate.at >= start && gate.at + gate.width <= start + length) {
                used.add(gate);
                return { at: gate.at, width: gate.width };
              }
              // else along the side of the square, as near the gate as it
              // gets, and the gate's street bends to it, unless the gate
              // opens onto a lane along the wall already
              const w = Math.min(
                randomInt(
                  random,
                  settings.mainWidth.min,
                  settings.mainWidth.max,
                ),
                length,
              );
              return {
                at: Math.min(start + length - w, Math.max(start, gate.at)),
                width: w,
                ...(!layout.wallStreet && { bend: gate }),
              };
            },
            (w) => {
              const drawn = randomInt(
                random,
                settings.mainWidth.min,
                settings.mainWidth.max,
              );
              return Math.min(drawn, w);
            },
            (length) =>
              randomInt(random, 2, Math.max(2, Math.floor(length / 3))),
            layMain,
            (area, horizontal, gate) => {
              layStreet(area, 'main', horizontal);
              used.add(gate);
            },
            mask,
          )
        : mainStreets(region, entries, random, cut);

  // every other gate, straight in to a street, unless it opens onto one
  const touches = (gate: PlanGate) =>
    gateTiles(gate, width, height, 0).some(
      ({ x, y }) =>
        x >= 0 && y >= 0 && x < width && y < height && isStreet(x, y),
    );
  for (const gate of gates) {
    if (!used.has(gate) && !touches(gate)) {
      joinGate(gate, pending, cut, width, height);
    }
  }

  // lanes, until every block is small enough or has no room for one
  const blocks: Area[] = [];
  while (pending.length > 0) {
    const box = pending.pop() as Area;
    const short = Math.min(box.width, box.height);
    const long = Math.max(box.width, box.height);
    if (short <= settings.blockDepth.max && long <= settings.blockLength) {
      blocks.push(box);
      continue;
    }
    // across the longer side first
    const horizontal =
      box.height === box.width ? random() < 0.5 : box.height > box.width;
    const parts = cut(box, horizontal, 'lane') ?? cut(box, !horizontal, 'lane');
    if (parts) {
      pending.push(...parts);
    } else {
      blocks.push(box);
    }
  }

  // a gate still on its own: straight in to the first street on its way,
  // or, when there is none, straight in and then sideways to the nearest
  const lay = (band: Area, horizontal: boolean) => {
    layStreet(band, 'main', horizontal);
    const kept = blocks.flatMap((block) => subtract(block, band));
    blocks.length = 0;
    blocks.push(...kept);
  };
  for (const gate of gates) {
    if (touches(gate)) {
      continue;
    }
    const across = gate.side === 'top' || gate.side === 'bottom';
    const depth = across ? height : width;
    let joined = false;
    for (let row = 0; row < depth && !joined; ++row) {
      const tiles = gateTiles(gate, width, height, row);
      if (tiles.some(({ x, y }) => isStreet(x, y))) {
        if (row > 0) {
          lay(boxOfRows(gate, width, height, row), !across);
        }
        joined = true;
      }
    }
    if (!joined) {
      const bend = findBend(gate, width, height, isStreet);
      if (bend) {
        lay(bend.inward, !across);
        if (bend.sideways) {
          lay(bend.sideways, across);
        }
      }
    }
  }

  return { streets, blocks, ends };
}

/** The tiles of the plan `row` tiles in from a gate, across its width. */
function gateTiles(
  gate: PlanGate,
  width: number,
  height: number,
  row: number,
): { x: number; y: number }[] {
  return Array.from({ length: gate.width }, (_, i) => {
    const along = gate.at + i;
    switch (gate.side) {
      case 'top':
        return { x: along, y: row };
      case 'bottom':
        return { x: along, y: height - 1 - row };
      case 'left':
        return { x: row, y: along };
      default:
        return { x: width - 1 - row, y: along };
    }
  });
}

/**
 * The shortest way from a gate to a street that runs straight in and then
 * sideways, as wide as the gate both ways: in to some depth, then along the
 * side of the plan, to the left or the right, until a tile of the next
 * column is a street, or with no way sideways when a street lies right
 * beside the way in. Nothing when there is no street that way.
 */
function findBend(
  gate: PlanGate,
  width: number,
  height: number,
  isStreet: (x: number, y: number) => boolean,
): { inward: Area; sideways?: Area } | undefined {
  const across = gate.side === 'top' || gate.side === 'bottom';
  const [length, depth] = across ? [width, height] : [height, width];
  // a tile `u` along the side and `v` in from it, in the plan
  const tile = (u: number, v: number) => {
    switch (gate.side) {
      case 'top':
        return { x: u, y: v };
      case 'bottom':
        return { x: u, y: height - 1 - v };
      case 'left':
        return { x: v, y: u };
      default:
        return { x: width - 1 - v, y: u };
    }
  };
  /** The rectangle from `u0` to `u1` along the side and `v0` to `v1` in from it, the ends left out. */
  const box = (u0: number, u1: number, v0: number, v1: number): Area => {
    const a = tile(u0, v0);
    const b = tile(u1 - 1, v1 - 1);
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return {
      x,
      y,
      width: Math.max(a.x, b.x) - x + 1,
      height: Math.max(a.y, b.y) - y + 1,
    };
  };
  const w = gate.width;
  let best: { cost: number; inward: Area; sideways?: Area } | undefined;
  for (let v = 1; v + w <= depth; ++v) {
    for (const step of [-1, 1]) {
      for (let t = 1; ; ++t) {
        const u = step < 0 ? gate.at - t : gate.at + w - 1 + t;
        if (u < 0 || u >= length || (best && v + t >= best.cost)) {
          break;
        }
        const hits = Array.from({ length: w }, (_, i) => tile(u, v + i)).some(
          ({ x, y }) => isStreet(x, y),
        );
        if (hits) {
          if (t > 1) {
            const [u0, u1] = step < 0 ? [u + 1, gate.at] : [gate.at + w, u];
            best = {
              cost: v + t,
              inward: box(gate.at, gate.at + w, 0, v + w),
              sideways: box(u0, u1, v, v + w),
            };
          }
          break;
        }
      }
    }
  }
  return best;
}

/** The rectangle of the first `rows` rows of the plan in from a gate. */
function boxOfRows(
  gate: PlanGate,
  width: number,
  height: number,
  rows: number,
): Area {
  switch (gate.side) {
    case 'top':
      return { x: gate.at, y: 0, width: gate.width, height: rows };
    case 'bottom':
      return { x: gate.at, y: height - rows, width: gate.width, height: rows };
    case 'left':
      return { x: 0, y: gate.at, width: rows, height: gate.width };
    default:
      return { x: width - rows, y: gate.at, width: rows, height: gate.width };
  }
}

/** What is left of a rectangle once another is taken out of it, as up to four rectangles. */
function subtract(box: Area, hole: Area): Area[] {
  const left = Math.max(box.x, hole.x);
  const right = Math.min(box.x + box.width, hole.x + hole.width);
  const top = Math.max(box.y, hole.y);
  const bottom = Math.min(box.y + box.height, hole.y + hole.height);
  if (left >= right || top >= bottom) {
    return [box];
  }
  return [
    { x: box.x, y: box.y, width: box.width, height: top - box.y },
    {
      x: box.x,
      y: bottom,
      width: box.width,
      height: box.y + box.height - bottom,
    },
    { x: box.x, y: top, width: left - box.x, height: bottom - top },
    {
      x: right,
      y: top,
      width: box.x + box.width - right,
      height: bottom - top,
    },
  ].filter((part) => part.width > 0 && part.height > 0);
}

/**
 * Joins a gate to the streets with a main street of its width, straight in
 * from it, through the piece of `pending` that its way in starts in: to the
 * street at the piece's far side, or, when there is none, after a main street
 * across the piece, cut first, which it then meets. Changes `pending` in
 * place. Leaves the gate alone when neither fits.
 */
function joinGate(
  gate: PlanGate,
  pending: Area[],
  cut: (
    box: Area,
    horizontal: boolean,
    rank: Street['rank'],
    how?: CutHow,
  ) => Area[] | undefined,
  width: number,
  height: number,
): void {
  const horizontal = gate.side === 'left' || gate.side === 'right';
  const how: CutHow = {
    fixed: { at: gate.at, width: gate.width },
    entry: gate.side === 'top' || gate.side === 'left' ? 0 : 1,
  };
  // the piece on the gate's side that spans its width
  const holds = (box: Area) => {
    const [start, length] = horizontal
      ? [box.y, box.height]
      : [box.x, box.width];
    return gate.at >= start && gate.at + gate.width <= start + length;
  };
  const atSide = (box: Area) =>
    gate.side === 'top'
      ? box.y === 0
      : gate.side === 'bottom'
        ? box.y + box.height === height
        : gate.side === 'left'
          ? box.x === 0
          : box.x + box.width === width;
  const index = pending.findIndex((box) => holds(box) && atSide(box));
  const box = pending[index];
  if (!box) {
    return;
  }
  const straight = cut(box, horizontal, 'main', how);
  if (straight) {
    pending.splice(index, 1, ...straight);
    return;
  }
  const across = cut(box, !horizontal, 'main');
  if (!across) {
    return;
  }
  // the part at the gate's side gets the way in
  const near = gate.side === 'top' || gate.side === 'left' ? 0 : 1;
  const [first, second] = across;
  const gatePart = near === 0 ? first : second;
  const other = near === 0 ? second : first;
  const inner = gatePart && cut(gatePart, horizontal, 'main', how);
  pending.splice(
    index,
    1,
    ...(inner ?? (gatePart ? [gatePart] : [])),
    ...(other ? [other] : []),
  );
}

/**
 * Lays the main streets round a square with `layMain`, a pinwheel: from every
 * side of the region the square does not touch, straight to the square,
 * flush with one of its corners (the top street along its left side, the
 * right street along its top, the bottom street along its right side, the
 * left street along its bottom), or at the place `where` gives, along the
 * side of the square it meets. A street that `where` marks `short` stops
 * short of the edge by `gap` of its length, leaving ground that is in no
 * block. A street that `where` gives a gate to `bend` to, a gate outside the
 * span of the square's side, starts at a turning line half way in instead,
 * and `layBend` lays the gate's street, straight in from the gate to the
 * turn, and a cross street along the turn from it to this street, of a
 * width `draw` picks; with no room for both, the street stops short. It returns the rectangles they leave, each bounded by streets and
 * the square: four round the square, and a strip beside a street that is not
 * flush. The square counts as street in `mask`, so lanes meet it. `draw`
 * picks the width of a main street that `where` does not fix, at most `w`.
 */
function squareStreets(
  region: Area,
  stride: number,
  square: Area,
  where: (side: TownSide) => {
    at?: number;
    width?: number;
    short?: boolean;
    bend?: PlanGate;
  },
  draw: (w: number) => number,
  gap: (length: number) => number,
  layMain: (area: Area, side: TownSide) => void,
  layBend: (area: Area, horizontal: boolean, gate: PlanGate) => void,
  mask: Uint8Array,
): Area[] {
  const [x0, y0] = [region.x, region.y];
  const [x1, y1] = [region.x + region.width, region.y + region.height];
  const { x, y } = square;
  const right = x + square.width;
  const bottom = y + square.height;
  for (let ty = y; ty < bottom; ++ty) {
    mask.fill(1, ty * stride + x, ty * stride + right);
  }
  /** The rectangle from `u0` to `u1` along a side, and from `v0` to `v1` in from its edge, both ends left out, in the coordinates of the plan. */
  const frame = (
    side: TownSide,
    u0: number,
    u1: number,
    v0: number,
    v1: number,
  ): Area => {
    switch (side) {
      case 'top':
        return { x: u0, y: y0 + v0, width: u1 - u0, height: v1 - v0 };
      case 'bottom':
        return { x: u0, y: y1 - v1, width: u1 - u0, height: v1 - v0 };
      case 'left':
        return { x: x0 + v0, y: u0, width: v1 - v0, height: u1 - u0 };
      default:
        return { x: x1 - v1, y: u0, width: v1 - v0, height: u1 - u0 };
    }
  };
  /** A street from `side`, if it has room: its width, where it starts along the square, `flush` where `where` does not fix it, and how far in from the edge it starts: past a gap before a closed side, or past the bend from a gate. */
  interface Planned {
    w: number;
    at: number;
    from: number;
    bend?: { gate: PlanGate; turn: number; cross: number };
  }
  const plan = (
    side: TownSide,
    depth: number,
    span: number,
    flush: (w: number) => number,
  ): Planned => {
    if (depth <= 0) {
      return { w: 0, at: flush(0), from: 0 };
    }
    const wanted = where(side);
    const w = wanted.width ?? draw(span);
    const at = wanted.at ?? flush(w);
    if (wanted.bend) {
      // the gate's street, a cross street at the turn, and on to the square
      const cross = draw(depth);
      if (depth - cross >= 2) {
        const turn = Math.floor((depth - cross) / 2);
        return {
          w,
          at,
          from: turn + cross,
          bend: { gate: wanted.bend, turn, cross },
        };
      }
      // no room for a bend: the street stops short, as before a closed side
      const short = gap(depth);
      return depth - short < 1
        ? { w: 0, at: flush(0), from: 0 }
        : { w, at, from: short };
    }
    const short = wanted.short === true ? gap(depth) : 0;
    if (depth - short < 1) {
      return { w: 0, at: flush(0), from: 0 };
    }
    return { w, at, from: short };
  };
  const planned: [TownSide, Planned, number][] = [
    ['top', plan('top', y - y0, square.width, () => x), y - y0],
    ['right', plan('right', x1 - right, square.height, () => y), x1 - right],
    [
      'bottom',
      plan('bottom', y1 - bottom, square.width, (w) => right - w),
      y1 - bottom,
    ],
    ['left', plan('left', x - x0, square.height, (w) => bottom - w), x - x0],
  ];
  const [, top] = planned[0] as [TownSide, Planned, number];
  const [, east] = planned[1] as [TownSide, Planned, number];
  const [, south] = planned[2] as [TownSide, Planned, number];
  const [, west] = planned[3] as [TownSide, Planned, number];
  for (const [side, street, depth] of planned) {
    if (street.w > 0) {
      layMain(
        frame(side, street.at, street.at + street.w, street.from, depth),
        side,
      );
    }
  }
  const pieces = [
    // round the square, clockwise from the top left
    { x: x0, y: y0, width: x - x0, height: west.at - y0 },
    { x: top.at + top.w, y: y0, width: x1 - top.at - top.w, height: y - y0 },
    {
      x: right,
      y: east.at + east.w,
      width: x1 - right,
      height: y1 - east.at - east.w,
    },
    { x: x0, y: bottom, width: south.at - x0, height: y1 - bottom },
    // the strips beside the streets that are not flush
    { x, y: y0, width: top.at - x, height: y - y0 },
    { x: right, y, width: x1 - right, height: east.at - y },
    {
      x: south.at + south.w,
      y: bottom,
      width: right - south.at - south.w,
      height: y1 - bottom,
    },
    {
      x: x0,
      y: west.at + west.w,
      width: x - x0,
      height: bottom - west.at - west.w,
    },
  ].filter((box) => box.width > 0 && box.height > 0);

  // the bends: the ground the street no longer covers goes back to the
  // pieces, and the gate's street and the cross street are cut out of them
  let bent = false;
  for (const [side, street] of planned) {
    const { bend } = street;
    if (!bend) {
      continue;
    }
    bent = true;
    const { gate, turn, cross } = bend;
    const along = side === 'top' || side === 'bottom';
    pieces.push(frame(side, street.at, street.at + street.w, 0, street.from));
    const entry = frame(side, gate.at, gate.at + gate.width, 0, turn);
    const turning = frame(
      side,
      Math.min(gate.at, street.at),
      Math.max(gate.at + gate.width, street.at + street.w),
      turn,
      turn + cross,
    );
    layBend(entry, !along, gate);
    layBend(turning, along, gate);
    for (const hole of [entry, turning]) {
      const kept = pieces.flatMap((piece) => subtract(piece, hole));
      pieces.length = 0;
      pieces.push(...kept);
    }
  }
  return bent ? mergeAligned(pieces) : pieces;
}

/** Joins the rectangles that share a whole side, until none do. */
function mergeAligned(boxes: readonly Area[]): Area[] {
  const merged = [...boxes];
  for (let joined = true; joined;) {
    joined = false;
    for (let i = 0; i < merged.length && !joined; ++i) {
      for (let j = i + 1; j < merged.length && !joined; ++j) {
        const a = merged[i] as Area;
        const b = merged[j] as Area;
        let box: Area | undefined;
        if (a.x === b.x && a.width === b.width) {
          if (a.y + a.height === b.y) {
            box = { ...a, height: a.height + b.height };
          } else if (b.y + b.height === a.y) {
            box = { ...b, height: a.height + b.height };
          }
        } else if (a.y === b.y && a.height === b.height) {
          if (a.x + a.width === b.x) {
            box = { ...a, width: a.width + b.width };
          } else if (b.x + b.width === a.x) {
            box = { ...b, width: a.width + b.width };
          }
        }
        if (box) {
          merged.splice(j, 1);
          merged[i] = box;
          joined = true;
        }
      }
    }
  }
  return merged;
}

/**
 * Lays the main streets with `cut` and returns what they leave, for the lanes
 * to cut: the spine across the whole area, the way of the pair of open sides
 * that are both open, or else across the longer side, and in each half beside
 * it the other main street, from that half's own open side to the spine.
 */
function mainStreets(
  region: Area,
  entries: {
    has: (side: TownSide) => boolean;
    how: (side: TownSide) => CutHow;
    use: (side: TownSide) => void;
  },
  random: Random,
  cut: (
    box: Area,
    horizontal: boolean,
    rank: Street['rank'],
    how?: CutHow,
  ) => Area[] | undefined,
): Area[] {
  const { has, how, use } = entries;
  const across = has('left') || has('right');
  const down = has('top') || has('bottom');
  if (!across && !down) {
    // a street that leads nowhere, along the longer side, for the lanes to start from
    return (
      cut(region, region.width >= region.height, 'main', { free: true }) ?? [
        region,
      ]
    );
  }
  const bothAcross = has('left') && has('right');
  const bothDown = has('top') && has('bottom');
  const spineHorizontal =
    across !== down
      ? across
      : bothAcross !== bothDown
        ? bothAcross
        : region.width !== region.height
          ? region.width > region.height
          : random() < 0.5;

  /** Cuts a main street from `side`, at its gate where that fits, and marks the gate joined. */
  const cutFrom = (
    box: Area,
    horizontal: boolean,
    side: TownSide | undefined,
    spine: boolean,
  ): Area[] | undefined => {
    if (side && how(side).fixed) {
      const parts = cut(box, horizontal, 'main', { spine, ...how(side) });
      if (parts) {
        use(side);
        return parts;
      }
    }
    return cut(box, horizontal, 'main', { spine });
  };

  // the spine starts at a gate, when a side of its way has one
  const ends: TownSide[] = spineHorizontal
    ? ['left', 'right']
    : ['top', 'bottom'];
  const gated = ends.filter((side) => how(side).fixed !== undefined);
  const from =
    gated.length === 2 ? (random() < 0.5 ? gated[0] : gated[1]) : gated[0];
  const halves = cutFrom(region, spineHorizontal, from, true);
  if (!halves) {
    return [region];
  }
  const crossing = spineHorizontal ? down : across;
  const outer: [TownSide, TownSide] = spineHorizontal
    ? ['top', 'bottom']
    : ['left', 'right'];
  return halves.flatMap((half) => {
    // a spine along an edge of the region leaves one half, on either side of it
    const isFirst = spineHorizontal ? half.y === region.y : half.x === region.x;
    const side = outer[isFirst ? 0 : 1];
    if (!crossing || !has(side)) {
      return [half];
    }
    return cutFrom(half, !spineHorizontal, side, false) ?? [half];
  });
}
