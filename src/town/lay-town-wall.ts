import type { Area } from '../core/area';
import { assertRange } from '../core/assert-range';
import { assertTile } from '../core/assert-tile';
import { assertWholeNumber } from '../core/assert-whole-number';
import { randomInt } from '../core/random-int';
import type { Random } from '../core/random';
import type { Range } from '../core/range';
import { Tile } from '../core/tile';
import type { TileValue } from '../core/tile-value';
import { assertAreaSpec } from '../pipeline/assert-area-spec';
import type { MapState } from '../pipeline/map-state';
import type { MapStep } from '../pipeline/map-step';
import { placeAreas } from '../pipeline/place-areas';
import { Reserve } from '../pipeline/reserve';
import { reserveTile } from '../pipeline/reserve-tile';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import type { TownGate } from '../rooms/town-gate';
import type { TownSide } from '../rooms/town-side';
import type { TownWall } from '../rooms/town-wall';
import type { LayTownWallOptions } from './lay-town-wall-options';

const SIDES: readonly TownSide[] = ['top', 'right', 'bottom', 'left'];

/** What `layTownWall` uses and adds. */
export interface LaidTownWalls {
  townWalls: TownWall[];
}

/**
 * A step that lays a town wall of `tile` along the chosen `sides` of its
 * area, `inset` tiles in from its edge and `thickness` tiles thick, joined at
 * the corners it turns. On a side without a wall the walls beside it run on
 * to the edge of the area, so the town is open there. Each walled side gets
 * `gates`, or with `totalGates` the wall gets that many, shared out among
 * its sides at random (see `shareGates`), and each side's gates are spread
 * along it, each in the middle of its share of the side,
 * moved at random by up to a quarter of the room there, at least a tile from
 * a corner and from the next gate. A gate stays wall, reserved `Openable`,
 * for `openExits` with `at: 'gates'` to open; the rest of the wall is
 * reserved `Solid`. A wall with no gates, on every side, closes the town in,
 * which is the caller's choice.
 *
 * It paints over every tile that is not reserved. `layStreets` plans its
 * streets inside the wall and leads its main streets to the gates. It adds
 * `townWalls`, appended to those of the steps before it. A wall that leaves
 * no ground inside throws an ordinary `Error`, which `pipeline` answers with
 * a new map. Throws a `RangeError` at once for a bad option.
 */
export function layTownWall(
  options: LayTownWallOptions = {},
): MapStep<Partial<LaidTownWalls>, LaidTownWalls> {
  const {
    sides = SIDES,
    inset = 3,
    thickness = 1,
    totalGates,
    gateWidth = { min: 3, max: 3 },
    tile = Tile.Wall,
    area = {},
    count,
  } = options;
  for (const side of sides) {
    if (!SIDES.includes(side)) {
      throw new RangeError(
        `sides must hold only ${SIDES.join(', ')}, got ${side}`,
      );
    }
  }
  if (new Set(sides).size !== sides.length) {
    throw new RangeError(
      `sides must not name a side twice, got ${sides.join(', ')}`,
    );
  }
  assertWholeNumber('inset', inset, 0);
  if (thickness !== 1 && thickness !== 2) {
    throw new RangeError(`thickness must be 1 or 2, got ${String(thickness)}`);
  }
  // with a total and no limit per side, a side may get any number of them
  const gates =
    options.gates ??
    (totalGates ? { min: 0, max: totalGates.max } : { min: 1, max: 1 });
  assertRange('gates', gates, 0);
  if (totalGates) {
    assertRange('totalGates', totalGates, 0);
    const [least, most] = [sides.length * gates.min, sides.length * gates.max];
    if (totalGates.max < least || totalGates.min > most) {
      throw new RangeError(
        `totalGates (${String(totalGates.min)} to ${String(totalGates.max)}) has no number of gates that ${String(sides.length)} walled sides can hold with gates (${String(gates.min)} to ${String(gates.max)}) on each: ${String(least)} to ${String(most)}`,
      );
    }
  }
  assertRange('gateWidth', gateWidth, 1);
  assertTile('tile', tile);
  if (count) {
    assertRange('count', count, 0);
  }

  return step<Partial<LaidTownWalls>, LaidTownWalls>(
    'layTownWall',
    {
      adds: ['townWalls'],
      validate: (state) => {
        assertAreaSpec(area, count, state.grid.width, state.grid.height);
      },
    },
    (state, { random }) => {
      const townWalls = [...(state.townWalls ?? [])];
      for (const box of placeAreas(state, random, area, count, {
        step: 'layTownWall',
      })) {
        townWalls.push(
          buildWall(state, box, new Set(sides), inset, thickness, tile),
        );
        const wall = townWalls[townWalls.length - 1] as TownWall;
        wall.gates = placeGates(
          state,
          wall,
          random,
          gates,
          gateWidth,
          tile,
          totalGates,
        );
      }
      return { townWalls };
    },
  );
}

/** Lays the wall round `box` and returns it, without gates yet. */
function buildWall(
  state: MapState,
  box: Area,
  walled: ReadonlySet<TownSide>,
  inset: number,
  thickness: number,
  tile: TileValue,
): TownWall {
  const left = walled.has('left') ? box.x + inset : box.x;
  const top = walled.has('top') ? box.y + inset : box.y;
  const right = walled.has('right')
    ? box.x + box.width - 1 - inset
    : box.x + box.width - 1;
  const bottom = walled.has('bottom')
    ? box.y + box.height - 1 - inset
    : box.y + box.height - 1;
  const interior: Area = {
    x: left + (walled.has('left') ? thickness : 0),
    y: top + (walled.has('top') ? thickness : 0),
    width: 0,
    height: 0,
  };
  interior.width =
    right - (walled.has('right') ? thickness : 0) - interior.x + 1;
  interior.height =
    bottom - (walled.has('bottom') ? thickness : 0) - interior.y + 1;
  if (interior.width < 1 || interior.height < 1) {
    throw new Error(
      `A town wall round an area of ${String(box.width)} by ${String(box.height)} tiles, set in by ${String(inset)} and ${String(thickness)} thick, leaves no ground inside. Make the area larger, or the inset smaller.`,
    );
  }
  const { grid, reserved } = state;
  for (let y = top; y <= bottom; ++y) {
    for (let x = left; x <= right; ++x) {
      const inside =
        x >= interior.x &&
        y >= interior.y &&
        x < interior.x + interior.width &&
        y < interior.y + interior.height;
      if (!inside && reserved[y * grid.width + x] === Reserve.None) {
        stampTile(state, x, y, tile);
        reserveTile(state, x, y, Reserve.Solid);
      }
    }
  }
  return {
    area: {
      x: left,
      y: top,
      width: right - left + 1,
      height: bottom - top + 1,
    },
    interior,
    sides: SIDES.filter((side) => walled.has(side)),
    thickness,
    gates: [],
  };
}

/** The gates of each walled side, each reserved `Openable`, in the order of `SIDES`: with `total`, that many shared out among the sides (see `shareGates`), else `gates` drawn for each side. */
function placeGates(
  state: MapState,
  wall: TownWall,
  random: Random,
  gates: Range,
  gateWidth: Range,
  tile: TileValue,
  total?: Range,
): TownGate[] {
  const { interior, area, thickness } = wall;
  const lengthOf = (side: TownSide) =>
    side === 'top' || side === 'bottom' ? interior.width : interior.height;
  const shared =
    total && shareGates(wall.sides, lengthOf, random, gates, gateWidth, total);
  const placed: TownGate[] = [];
  for (const side of wall.sides) {
    const across = side === 'top' || side === 'bottom';
    const start = across ? interior.x : interior.y;
    const length = lengthOf(side);
    const widths = shared?.get(side);
    const wanted = widths
      ? widths.length
      : randomInt(random, gates.min, gates.max);
    for (let k = 0; k < wanted; ++k) {
      // its share of the side, a tile clear of each end
      const from = start + Math.floor((k * length) / wanted) + 1;
      const to = start + Math.floor(((k + 1) * length) / wanted) - 2;
      const width =
        widths?.[k] ?? randomInt(random, gateWidth.min, gateWidth.max);
      const room = to - from - width + 2;
      if (room < 1) {
        continue;
      }
      const drift = Math.floor((room - 1) / 4);
      const at =
        from + Math.floor((room - 1) / 2) + randomInt(random, -drift, drift);
      const line =
        side === 'top'
          ? area.y
          : side === 'bottom'
            ? area.y + area.height - thickness
            : side === 'left'
              ? area.x
              : area.x + area.width - thickness;
      const gate: Area = across
        ? { x: at, y: line, width, height: thickness }
        : { x: line, y: at, width: thickness, height: width };
      for (let y = gate.y; y < gate.y + gate.height; ++y) {
        for (let x = gate.x; x < gate.x + gate.width; ++x) {
          if (state.grid.get(x, y) === tile) {
            reserveTile(state, x, y, Reserve.Openable);
          }
        }
      }
      placed.push({ side, area: gate });
    }
  }
  return placed;
}

/**
 * Shares a total of gates out among the walled sides, and draws their
 * widths. The total is drawn from the part of `total` that the sides can
 * hold, between `gates.min` and `gates.max` each; every side first gets its
 * `gates.min`, then each other gate goes to a random side below `gates.max`,
 * a side as likely as it is long. A side whose gates do not all fit, each in
 * its share of the side with a tile clear of each end, hands the last of
 * them to another side below `gates.max` that has room for one more, picked
 * the same way, and a gate that no side has room for is left out. Returns
 * the widths of the gates of each side, in order.
 */
function shareGates(
  sides: readonly TownSide[],
  lengthOf: (side: TownSide) => number,
  random: Random,
  gates: Range,
  gateWidth: Range,
  total: Range,
): Map<TownSide, number[]> {
  const shared = new Map<TownSide, number[]>(sides.map((side) => [side, []]));
  const low = Math.max(total.min, sides.length * gates.min);
  const high = Math.min(total.max, sides.length * gates.max);
  const count = low > high ? 0 : randomInt(random, low, high);
  const draw = () => randomInt(random, gateWidth.min, gateWidth.max);
  /** Whether the gates of a side, with one more of `extra` width, fit in their shares. */
  const fits = (side: TownSide, extra?: number) => {
    const widths = [...(shared.get(side) ?? [])];
    if (extra !== undefined) {
      widths.push(extra);
    }
    const length = lengthOf(side);
    return widths.every((width, k) => {
      const share =
        Math.floor(((k + 1) * length) / widths.length) -
        Math.floor((k * length) / widths.length);
      return share >= width + 2;
    });
  };
  /** A random side among those that pass, a side as likely as it is long. */
  const pick = (passes: (side: TownSide) => boolean) => {
    const open = sides.filter(passes);
    const sum = open.reduce((total, side) => total + lengthOf(side), 0);
    let spot = random() * sum;
    for (const side of open) {
      spot -= lengthOf(side);
      if (spot < 0) {
        return side;
      }
    }
    return open[open.length - 1];
  };
  const below = (side: TownSide) => (shared.get(side)?.length ?? 0) < gates.max;
  for (const side of sides) {
    for (let k = 0; k < gates.min; ++k) {
      shared.get(side)?.push(draw());
    }
  }
  for (let k = sides.length * gates.min; k < count; ++k) {
    const side = pick(below);
    if (side) {
      shared.get(side)?.push(draw());
    }
  }
  // a gate that finds no room on its side goes to another side with room
  for (const side of sides) {
    const widths = shared.get(side) ?? [];
    while (widths.length > 0 && !fits(side)) {
      const width = widths.pop() as number;
      const other = pick(
        (candidate) =>
          candidate !== side && below(candidate) && fits(candidate, width),
      );
      if (other) {
        shared.get(other)?.push(width);
      }
    }
  }
  return shared;
}
