import type { Area } from '../core/area';
import { boundsOf } from '../core/bounds-of';
import { pickRandom } from '../core/pick-random';
import type { Point } from '../core/point';
import { randomInt } from '../core/random-int';
import type { Random } from '../core/random';
import type { Range } from '../core/range';
import { shuffle } from '../core/shuffle';
import { Tile } from '../core/tile';
import { isFree } from '../pipeline/is-free';
import type { MapState } from '../pipeline/map-state';
import { Reserve } from '../pipeline/reserve';
import { reserveTile } from '../pipeline/reserve-tile';
import { stampTile } from '../pipeline/stamp-tile';
import type { BuildingSide } from '../rooms/building-side';
import { TownWallTile } from './town-wall-tile';
import type { Garden } from './find-gardens';
import { createEdgeDistance } from './create-edge-distance';
import { growLots } from './grow-lots';
import type { EmptyFootprint } from './grow-lots';
import { layTemplateBuildings } from './lay-template-buildings';
import type { Rotation } from '../core/rotation';
import type { RoomTemplate } from '../rooms/templates/room-template';
import type { TemplateCell } from '../rooms/templates/template-cell';

/** The settings of `layBuildings`, the options of `placeBuildings` with their defaults. */
export interface BuildingSettings {
  frontage: Range;
  depth: Range;
  /** The chance that a building that fits is built, rather than left an empty plot. */
  fill: number;
  /** The tiles kept free between a building and the edge of the map. */
  margin: number;
  joined: number;
  setbackChance: number;
  /** What a building does where it reaches a town wall: keeps a tile clear of it, or uses it as its own wall. */
  walls: 'gap' | 'merge';
  /** The templates, placed before every other building (see `layTemplateBuildings`). */
  templates: readonly RoomTemplate[];
  /** The chance that an `Exit` cell of a template is a door. */
  doorChance: number;
  /** Whether the buildings stand along every road, or round the `squares` alone. */
  along: 'roads' | 'squares';
}

/** A building as `layBuildings` built it, in the coordinates of the map it was given. */
export interface LaidBuilding {
  /** The box of the building, its walls included. */
  footprint: Area;
  /** The floors of its rooms: one room inside its walls, until `layInteriors` splits it. */
  rooms: Area[];
  /** The openings in its inner walls, between two of its rooms, by their indices in `rooms`. */
  openings: { position: Point; rooms: [number, number]; door: boolean }[];
  /** Its doors in the outer walls, the front door first. */
  doors: Point[];
  /** The side its front door is in. */
  front: BuildingSide;
  /** For a building made from a template: which template, how it was placed, its cells as placed, whether each `Exit`, `Door` and `OptionalExit` cell is a door, in the coordinates of the map, and the `OptionalExit` walls that `openYards` may open, with the tile beyond each. Its one room is the box of the template, walls included. */
  template?: {
    index: number;
    name?: string;
    rotation: Rotation;
    mirrored: boolean;
    cells: TemplateCell[][];
    cellDoors: { x: number; y: number; door: boolean }[];
    yardDoors: { wall: Point; outside: Point }[];
  };
}

/** A side of the buildings that face a road: `out` is the step from a building's front towards the road. */
interface Facing {
  front: BuildingSide;
  out: Point;
}

const FACINGS: readonly Facing[] = [
  { front: 'top', out: { x: 0, y: -1 } },
  { front: 'right', out: { x: 1, y: 0 } },
  { front: 'bottom', out: { x: 0, y: 1 } },
  { front: 'left', out: { x: -1, y: 0 } },
];

/** A straight run of frontage: free tiles in a line, each with a road right beyond it on the side of `facing`. */
interface Run {
  facing: Facing;
  /** The row (for a top or bottom front) or column of the run. */
  line: number;
  /** The first and the last tile along the line. */
  start: number;
  end: number;
  /** For the opening of a hedge: how many tiles behind the line the ground of the garden starts, and whether a building may stand on a tile. The run is the tiles by the road in front of the opening. */
  garden?: { back: number; holds: (tile: Point) => boolean };
}

/** A building that fits, in the frame of its run: along the line, and back from it. */
interface Fit {
  /** Its first tile along the line, and its width there. */
  left: number;
  width: number;
  /** How far back from the line its front wall stands, and its depth from there. */
  setback: number;
  depth: number;
  /** Its front door, along the line. */
  door: number;
}

/**
 * Builds along the roads of a map: every straight run of free ground with
 * `Road` right beyond it is walked from its start, the longest first, and
 * gets buildings one after the other: a rectangle of `Wall` round `Floor`,
 * with a `Door` in the front wall, the one that faces the road. The next
 * building shares the side wall of the one before by the chance `joined`, or
 * else keeps a tile clear of it. A building may stand a tile back
 * (`setbackChance`), with ground in front of its door, and its depth is drawn
 * on its own, so a row is not one long rectangle. Where no building fits at
 * the start of the run, one is tried with its door there, straight on the
 * road or a tile back from it, which is how buildings come to stand along a
 * road at a slant. A building covers free tiles only, keeps a tile clear of
 * every other building but the one it is joined to, and is at most about half
 * as deep as the free ground behind it when a road lies at the back, so the
 * buildings behind it have room too, with a tile between them. Every tile of a
 * building is reserved `Solid`, and none comes within `margin` tiles of the
 * edge of the map (`edgeDistance`, in the coordinates of the area). A building that fits is left out by the
 * chance `1 - fill`: nothing is stamped there, and the next building stands a
 * tile past its footprint, free. Its ground is an empty lot, measured once
 * every building stands (see `growLots`). The `templates` are placed before all of it,
 * and the other buildings keep their distance from them (see
 * `layTemplateBuildings`). Changes the map in place.
 *
 * A block with a hedge round it (`gardens`) is left out of the walk. One that
 * is `built` gets a building for each opening where one fits: inside the
 * hedge, its door in line with the opening, and clear of the ground right
 * behind the other openings. The ground of its `yards`, round a square inside
 * the hedge, is walked like any other instead, whether or not it is `built`.
 * With `along: 'squares'` only the frontage of the `squares` is walked, and no
 * opening gets a building.
 */
export function layBuildings(
  state: MapState,
  random: Random,
  settings: BuildingSettings,
  townWall: Uint8Array = new Uint8Array(state.grid.width * state.grid.height),
  squares: readonly Area[] = [],
  edgeDistance = createEdgeDistance(
    { x: 0, y: 0, width: state.grid.width, height: state.grid.height },
    state.grid.width,
    state.grid.height,
  ),
  gardens: readonly Garden[] = [],
): { buildings: LaidBuilding[]; lots: Area[] } {
  const { grid } = state;
  const { width, height } = grid;
  const inMargin = (x: number, y: number) =>
    edgeDistance(x, y) < settings.margin;
  // the building that took each tile, or -1
  const taken = new Int32Array(width * height).fill(-1);
  // the blocks with a hedge round them, and those that take no buildings
  const hedged = markAreas(
    gardens.map(({ block }) => block),
    width,
    height,
  );
  const shut = markAreas(
    gardens.flatMap(({ block, built }) => (built ? [] : [block])),
    width,
    height,
  );
  // but for the ground of a yard, which is built on like any along a road,
  // clear of the openings of its hedges
  for (const { yards, openings, splitOpening } of gardens) {
    if (yards.length === 0) {
      continue;
    }
    const ways = [...openings, ...(splitOpening ? [splitOpening] : [])].map(
      grow,
    );
    for (const mask of [hedged, shut]) {
      markAreas(yards, width, height, 0, mask);
      markAreas(ways, width, height, 1, mask);
    }
  }
  // the templates first
  const laid: LaidBuilding[] = layTemplateBuildings(
    state,
    random,
    settings.templates,
    settings.doorChance,
    taken,
    townWall,
    0,
    squares,
    inMargin,
    (x, y) => shut[y * width + x] === 1,
  );

  const isRoad = (x: number, y: number) =>
    grid.inBounds(x, y) && grid.get(x, y) === Tile.Road;
  const isUntaken = (x: number, y: number) =>
    isFree(state, x, y) && taken[y * width + x] === -1;
  // the walk along the roads leaves every hedged block to its openings
  const isFrontage = (x: number, y: number) =>
    isUntaken(x, y) && hedged[y * width + x] === 0;
  const takenBy = (x: number, y: number) =>
    grid.inBounds(x, y) ? (taken[y * width + x] ?? -1) : -1;
  const wallAt = (x: number, y: number): number =>
    grid.inBounds(x, y) ? (townWall[y * width + x] ?? 0) : 0;
  const merge = settings.walls === 'merge';

  const alongRoads = settings.along === 'roads';
  // what a building may face
  const isFaced = (x: number, y: number) =>
    isRoad(x, y) &&
    (alongRoads || squares.some((square) => contains(square, { x, y })));

  // the frontage, in straight runs
  const runs: Run[] = [];
  for (const facing of FACINGS) {
    const across = facing.out.y !== 0;
    const lines = across ? height : width;
    const length = across ? width : height;
    for (let line = 0; line < lines; ++line) {
      let start = -1;
      for (let along = 0; along <= length; ++along) {
        const [x, y] = across ? [along, line] : [line, along];
        const front =
          along < length &&
          isFrontage(x, y) &&
          isFaced(x + facing.out.x, y + facing.out.y);
        if (front && start === -1) {
          start = along;
        } else if (!front && start !== -1) {
          runs.push({ facing, line, start, end: along - 1 });
          start = -1;
        }
      }
    }
  }
  if (alongRoads) {
    runs.push(...findGardenRuns(gardens, isUntaken, isRoad));
  }
  const ordered = shuffle(random, runs).sort(
    (a, b) => b.end - b.start - (a.end - a.start),
  );

  const empty: EmptyFootprint[] = [];
  for (const run of ordered) {
    const { facing, line, garden } = run;
    const isOpen = garden
      ? (x: number, y: number) => isUntaken(x, y) && garden.holds({ x, y })
      : isFrontage;
    const across = facing.out.y !== 0;
    // the tile `back` tiles back from the line, at `along`
    const at = (along: number, back: number): Point => {
      const x = across ? along : line - facing.out.x * back;
      const y = across ? line - facing.out.y * back : along;
      return { x, y };
    };

    /** The most a building may reach back from the line at `along`, if its front wall stands `setback` back: up to a tile short of whatever ends the free ground, right up to the margin by the edge of the map, or about half way to a road behind it. */
    const reach = (along: number, setback: number): number => {
      let free = 0;
      for (;;) {
        const { x, y } = at(along, setback + free);
        if (!isOpen(x, y) || inMargin(x, y)) {
          // a road that gets no buildings needs no room for them
          if (isFaced(x, y)) {
            return Math.floor((free - 1) / 2);
          }
          // the margin is the gap, so it may reach right up to it
          if (inMargin(x, y)) {
            return free;
          }
          // a building that merges may take the town wall for its back
          return merge && wallAt(x, y) === TownWallTile.Wall
            ? free + 1
            : free - 1;
        }
        ++free;
      }
    };

    /**
     * Whether a building of that size fits there: its floor on open ground,
     * its walls on open ground, on the wall it shares with the building
     * before, or, merging, on a town wall, and the ring round it clear of
     * every other building and of the town walls and their gates, but where
     * a town wall runs on from one the building merged into.
     */
    const clear = (
      left: number,
      wide: number,
      setback: number,
      depth: number,
      joinTo: number,
    ): boolean => {
      const inFootprint = (along: number, back: number) =>
        along >= left &&
        along < left + wide &&
        back >= setback &&
        back < setback + depth;
      const merged = (along: number, back: number) => {
        const { x, y } = at(along, back);
        return inFootprint(along, back) && wallAt(x, y) === TownWallTile.Wall;
      };
      // a town wall runs on from one the building merged into, diagonals included
      const besideMerged = (along: number, back: number) => {
        for (let da = -1; da <= 1; ++da) {
          for (let db = -1; db <= 1; ++db) {
            if (merged(along + da, back + db)) {
              return true;
            }
          }
        }
        return false;
      };
      for (let along = left - 1; along <= left + wide; ++along) {
        for (let back = setback - 1; back <= setback + depth; ++back) {
          const { x, y } = at(along, back);
          const owner = takenBy(x, y);
          const wall = wallAt(x, y);
          if (inFootprint(along, back)) {
            const ring =
              along === left ||
              along === left + wide - 1 ||
              back === setback ||
              back === setback + depth - 1;
            const shared = owner === joinTo && owner !== -1;
            const onWall = merge && ring && wall === TownWallTile.Wall;
            if (inMargin(x, y) || (!isOpen(x, y) && !shared && !onWall)) {
              return false;
            }
          } else {
            if (owner !== -1 && owner !== joinTo) {
              return false;
            }
            if (wall === TownWallTile.Gate) {
              return false;
            }
            if (
              wall === TownWallTile.Wall &&
              !(merge && besideMerged(along, back))
            ) {
              return false;
            }
          }
        }
      }
      return true;
    };

    /** A building at `left`, `wide` tiles along the line, if one fits, with its door at `door` or, without it, anywhere along its front. */
    const fit = (
      left: number,
      wide: number,
      setback: number,
      deep: number,
      joinTo: number,
      door?: number,
    ): Fit | undefined => {
      let depth = deep;
      for (let along = left; along < left + wide; ++along) {
        // the wall shared with the building before is that building's
        if (!(joinTo !== -1 && along === left)) {
          depth = Math.min(depth, reach(along, setback));
        }
      }
      // one that merges tries less deep, until it merges or keeps clear
      const lowest = merge ? settings.depth.min : depth;
      while (depth >= lowest && !clear(left, wide, setback, depth, joinTo)) {
        --depth;
      }
      if (depth < settings.depth.min || depth < lowest) {
        return undefined;
      }
      // a door in the front wall, but at the corners, with open ground
      // between it and the road
      const doors: number[] = [];
      for (let along = left + 1; along < left + wide - 1; ++along) {
        if (door !== undefined && along !== door) {
          continue;
        }
        let path = true;
        for (let back = setback - 1; back >= 0 && path; --back) {
          const { x, y } = at(along, back);
          path = garden ? isUntaken(x, y) : isOpen(x, y);
        }
        const road = at(along, -1);
        const front = at(along, setback);
        if (
          path &&
          isFaced(road.x, road.y) &&
          wallAt(front.x, front.y) === TownWallTile.None
        ) {
          doors.push(along);
        }
      }
      if (doors.length === 0) {
        return undefined;
      }
      return {
        left,
        width: wide,
        setback,
        depth,
        door: pickRandom(random, doors),
      };
    };

    /** The next building of the row, starting at `left`: as wide as drawn, or narrower where that does not fit. */
    const fitRow = (left: number, joinTo: number): Fit | undefined => {
      const setback = random() < settings.setbackChance ? 1 : 0;
      const wide = randomInt(
        random,
        settings.frontage.min,
        settings.frontage.max,
      );
      const deep = randomInt(random, settings.depth.min, settings.depth.max);
      for (let w = wide; w >= settings.frontage.min; --w) {
        const found = fit(left, w, setback, deep, joinTo);
        if (found) {
          return found;
        }
      }
      return undefined;
    };

    /** A building with its door at `door`, straight on the road or a tile back. */
    const fitAround = (door: number): Fit | undefined => {
      const wide = randomInt(
        random,
        settings.frontage.min,
        settings.frontage.max,
      );
      const deep = randomInt(random, settings.depth.min, settings.depth.max);
      for (const setback of [0, 1]) {
        for (let inset = 1; inset <= wide - 2; ++inset) {
          const found = fit(door - inset, wide, setback, deep, -1, door);
          if (found) {
            return found;
          }
        }
      }
      return undefined;
    };

    /** A building just behind the opening of a hedge, its door straight in line with it, or a tile further back. */
    const fitGarden = (back: number): Fit | undefined => {
      const wide = randomInt(
        random,
        settings.frontage.min,
        settings.frontage.max,
      );
      const deep = randomInt(random, settings.depth.min, settings.depth.max);
      const further = random() < settings.setbackChance ? 1 : 0;
      const doors = shuffle(
        random,
        Array.from(
          { length: run.end - run.start + 1 },
          (_, i) => run.start + i,
        ),
      );
      for (const setback of [back + further, back + 1 - further]) {
        for (let w = wide; w >= settings.frontage.min; --w) {
          for (const door of doors) {
            const insets = shuffle(
              random,
              Array.from({ length: w - 2 }, (_, i) => i + 1),
            );
            for (const inset of insets) {
              const found = fit(door - inset, w, setback, deep, -1, door);
              if (found) {
                return found;
              }
            }
          }
        }
      }
      return undefined;
    };

    /** Stamps a building that fits, takes and reserves its tiles. */
    const build = (found: Fit, id: number): LaidBuilding => {
      const { left, setback, depth } = found;
      const right = left + found.width - 1;
      const last = setback + depth - 1;
      for (let a = left; a <= right; ++a) {
        for (let back = setback; back <= last; ++back) {
          const { x, y } = at(a, back);
          const edge =
            a === left || a === right || back === setback || back === last;
          stampTile(state, x, y, edge ? Tile.Wall : Tile.Floor);
          reserveTile(state, x, y, Reserve.Solid);
          // a town wall it merged into stays the town's
          if (
            taken[y * width + x] === -1 &&
            wallAt(x, y) === TownWallTile.None
          ) {
            taken[y * width + x] = id;
          }
        }
      }
      const door = at(found.door, setback);
      stampTile(state, door.x, door.y, Tile.Door);
      const footprint = boundsOf([at(left, setback), at(right, last)]);
      return {
        footprint,
        rooms: [
          {
            x: footprint.x + 1,
            y: footprint.y + 1,
            width: footprint.width - 2,
            height: footprint.height - 2,
          },
        ],
        openings: [],
        doors: [door],
        front: facing.front,
      };
    };

    /** Leaves a building that fits out, but for the wall it would have shared. */
    const leaveOut = (found: Fit, shared: boolean) => {
      empty.push({
        start: found.left + (shared ? 1 : 0),
        end: found.left + found.width - 1,
        setback: found.setback,
        depth: found.depth,
        at,
        isOpen,
      });
    };

    if (garden) {
      const found = fitGarden(garden.back);
      if (found && settings.fill < 1 && random() >= settings.fill) {
        leaveOut(found, false);
      } else if (found) {
        laid.push(build(found, laid.length));
      }
      continue;
    }

    let along = run.start;
    let joinTo = -1;
    while (along <= run.end) {
      const found =
        fitRow(along, joinTo) ?? (joinTo === -1 ? fitAround(along) : undefined);
      if (!found) {
        joinTo = -1;
        ++along;
        continue;
      }
      // an empty plot: no roll at all when every plot is built on
      if (settings.fill < 1 && random() >= settings.fill) {
        leaveOut(found, joinTo !== -1);
        joinTo = -1;
        along = found.left + found.width + 1;
        continue;
      }
      const id = laid.length;
      laid.push(build(found, id));
      const right = found.left + found.width - 1;
      joinTo = random() < settings.joined ? id : -1;
      along = joinTo === -1 ? right + 2 : right;
    }
  }
  return { buildings: laid, lots: growLots(empty, settings.depth.min) };
}

/** Sets the tiles of the areas to `value` in a mask of a byte per tile, row by row, for a map of `width` by `height`. */
function markAreas(
  areas: readonly Area[],
  width: number,
  height: number,
  value = 1,
  mask: Uint8Array = new Uint8Array(width * height),
): Uint8Array {
  for (const { x: left, y: top, width: wide, height: high } of areas) {
    for (let y = Math.max(0, top); y < Math.min(height, top + high); ++y) {
      for (let x = Math.max(0, left); x < Math.min(width, left + wide); ++x) {
        mask[y * width + x] = value;
      }
    }
  }
  return mask;
}

const contains = (area: Area, { x, y }: Point) =>
  x >= area.x &&
  y >= area.y &&
  x < area.x + area.width &&
  y < area.y + area.height;

/** The area and the tiles that share an edge or a corner with it. */
const grow = ({ x, y, width, height }: Area): Area => ({
  x: x - 1,
  y: y - 1,
  width: width + 2,
  height: height + 2,
});

/** A run for each opening of the hedges round the gardens that take buildings, where nothing but free ground lies between it and a road. An opening into a yard has none. */
function findGardenRuns(
  gardens: readonly Garden[],
  isUntaken: (x: number, y: number) => boolean,
  isRoad: (x: number, y: number) => boolean,
): Run[] {
  const runs: Run[] = [];
  for (const { built, sections, yards, openings, splitOpening } of gardens) {
    if (!built) {
      continue;
    }
    for (const opening of openings) {
      const { x, y } = opening;
      // the way out is the one with the garden behind it
      const facing = FACINGS.find(({ out }) =>
        sections.some((section) =>
          contains(section, { x: x - out.x, y: y - out.y }),
        ),
      );
      if (!facing) {
        continue;
      }
      const { out } = facing;
      if (
        yards.some((yard) => contains(yard, { x: x - out.x, y: y - out.y }))
      ) {
        continue;
      }
      let depth = 0;
      while (isUntaken(x + depth * out.x, y + depth * out.y)) {
        ++depth;
      }
      if (depth === 0 || !isRoad(x + depth * out.x, y + depth * out.y)) {
        continue;
      }
      const across = out.y !== 0;
      const start = across ? x : y;
      // the ground right behind the other openings stays clear
      const clear = [
        ...openings.filter((other) => other !== opening),
        ...(splitOpening ? [splitOpening] : []),
      ].map(grow);
      runs.push({
        facing,
        line: across ? y + (depth - 1) * out.y : x + (depth - 1) * out.x,
        start,
        end: start + (across ? opening.width : opening.height) - 1,
        garden: {
          back: depth,
          holds: (tile) =>
            sections.some((section) => contains(section, tile)) &&
            !clear.some((area) => contains(area, tile)),
        },
      });
    }
  }
  return runs;
}
