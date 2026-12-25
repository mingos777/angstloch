import { assertAreaSpec } from '../pipeline/assert-area-spec';
import { buildInArea } from '../pipeline/build-in-area';
import type { MapStep } from '../pipeline/map-step';
import { placeAreas } from '../pipeline/place-areas';
import { step } from '../pipeline/step';
import { createWalledShape } from '../rooms/create-walled-shape';
import { TemplateCell } from '../rooms/templates/template-cell';
import type { Room } from '../rooms/room';
import type { RoomShape } from '../rooms/room-shape';
import { assertPlaceBuildingsOptions } from './assert-place-buildings-options';
import { createTemplateRoom } from './create-template-room';
import { createEdgeDistance } from './create-edge-distance';
import { findGardens } from './find-gardens';
import type { Hedge } from '../planting/hedge';
import { layBuildings } from './lay-buildings';
import type { BuildingSettings } from './lay-buildings';
import type { PlaceBuildingsOptions } from './place-buildings-options';
import type { PlacedBuildings } from './placed-buildings';
import { openYards } from './open-yards';
import { TownWallTile } from './town-wall-tile';
import type { TownWall } from '../rooms/town-wall';
import type { Area } from '../core/area';
import { layInteriors } from './lay-interiors';
import type { InteriorSettings } from './lay-interiors';
import type { LaidBuilding } from './lay-buildings';
import type { Point } from '../core/point';

/**
 * A step that puts buildings along the roads: on the free ground right beside
 * every `Road` tile, whatever laid it, so it builds along the streets of
 * `layStreets` and the roads of `layRoads` alike. It reads nothing but the
 * grid and the `reserved` mask. Each building is a rectangle of `Wall` round
 * one room of `Floor`, with a `Door` in the wall that faces the road, its
 * front, and the next one along the road shares its side wall by the chance
 * `joined`, or keeps a tile clear of it, so the player can walk round it.
 * Buildings vary in width and depth, and some stand a tile back from the road
 * (`setbackChance`). A building covers free tiles only, trees included, and
 * keeps a tile clear of every other building but the one it is joined to.
 * When a road runs behind it too, it takes at most about half of the ground
 * between, so the buildings that face the other road have room as well.
 *
 * Some buildings get a back door into their yard, by the chance `backDoors`,
 * and every piece of open ground that the buildings cut off from the roads,
 * such as a yard closed in by a row, gets a door from a building that a road
 * reaches (see `openYards`), so every building and every piece of ground it
 * touches can be reached from the roads.
 *
 * Where a building reaches a town wall of `townWalls`, `walls` says what it
 * does: with `'gap'` it keeps a tile clear of it, as of another building, and
 * with `'merge'` it uses the town wall as its own wall there, its back
 * reaching the wall, and no door ever goes through it. Either way it keeps a
 * tile clear of a gate.
 *
 * A block with a hedge round it, from the `hedges` of `layHedges`, takes
 * buildings by the chance `hedged`: at most one behind each opening of its
 * hedge, its door in line with it. Hedges shut the yards in, so a garden whose
 * openings all lead to houses gets a back door from one of them.
 * Where a square of `placeSquares` lies inside the hedge, the ground round it
 * is a yard instead, whatever `hedged` says: buildings stand along all sides of
 * the square, and the ways in from the openings stay clear.
 *
 * With `along: 'squares'` the buildings stand round the squares alone, and
 * neither the other roads nor the openings of the hedges get any.
 *
 * With `templates`, buildings made from room templates are placed first,
 * each on the frontage of a street or of a square of `placeSquares`, or
 * inside a square, as its `placement` says (see `layTemplateBuildings`); a
 * template in a square is taken out of the square's shape. Each is one room that keeps the template's
 * fields, and the other buildings fill in round them. A copy that finds no
 * spot throws a `TemplatePlacementError`, which `pipeline` answers with a
 * new map.
 *
 * Every tile of a building is reserved `Solid`. Every room is a room of kind
 * `'buildingRoom'` in `rooms`, with its shape in `roomShapes` and its doors
 * in `roomExits`, the front door first, and every building adds a `'building'` group to
 * `roomGroups`, which its room points to with `Room.group`. The ground of a
 * building left out by `fill`, grown back from the road over the free ground
 * behind it, is a plot of kind `'lot'` in `plots`. It appends all
 * five to those of the steps before it, with ids that follow on. Throws a
 * `RangeError` at once for a bad option.
 */
export function placeBuildings(
  options: PlaceBuildingsOptions = {},
): MapStep<
  Partial<PlacedBuildings & { townWalls: TownWall[]; hedges: Hedge[] }>,
  PlacedBuildings
> {
  assertPlaceBuildingsOptions(options);
  const { area = {}, count } = options;
  const settings: BuildingSettings = {
    frontage: options.frontage ?? { min: 5, max: 8 },
    depth: options.depth ?? { min: 4, max: 7 },
    fill: options.fill ?? 1,
    margin: options.margin ?? 1,
    joined: options.joined ?? 0.7,
    setbackChance: options.setbackChance ?? 0.15,
    walls: options.walls ?? 'gap',
    templates: options.templates ?? [],
    doorChance: options.doorChance ?? 0.5,
    along: options.along ?? 'roads',
  };
  const backDoors = options.backDoors ?? 0.25;
  const hedged = options.hedged ?? 1;
  const interiors: InteriorSettings = {
    roomSize: options.roomSize ?? { min: 2, max: 4 },
    doorChance: settings.doorChance,
  };

  return step<
    Partial<PlacedBuildings & { townWalls: TownWall[]; hedges: Hedge[] }>,
    PlacedBuildings
  >(
    'placeBuildings',
    {
      adds: ['rooms', 'roomShapes', 'roomExits', 'roomGroups', 'plots'],
      validate: (state) => {
        assertAreaSpec(area, count, state.grid.width, state.grid.height);
      },
    },
    (state, { random }) => {
      const rooms = [...(state.rooms ?? [])];
      const roomShapes = [...(state.roomShapes ?? [])];
      const roomExits = [...(state.roomExits ?? [])];
      const roomGroups = [...(state.roomGroups ?? [])];
      const plots = [...(state.plots ?? [])];
      const hedges = state.hedges ?? [];
      // no roll at all when every hedged block takes buildings
      const built = new Set(
        hedges.filter(
          ({ around }) => around && (hedged === 1 || random() < hedged),
        ),
      );
      // the area holds the roads it builds along, so it may cover anything
      for (const box of placeAreas(state, random, area, count, {
        overlap: true,
      })) {
        const townWall = maskTownWalls(state.townWalls ?? [], box);
        // the squares that lie in the area, in its coordinates
        const squares = rooms
          .filter(
            (room) =>
              room.kind === 'square' &&
              room.x >= box.x &&
              room.y >= box.y &&
              room.x + room.width <= box.x + box.width &&
              room.y + room.height <= box.y + box.height,
          )
          .map(({ x, y, width, height }) => ({
            x: x - box.x,
            y: y - box.y,
            width,
            height,
          }));
        const gardens = findGardens(
          hedges,
          box,
          (hedge) => built.has(hedge),
          squares,
        );
        const edgeDistance = createEdgeDistance(
          box,
          state.grid.width,
          state.grid.height,
        );
        const laid = buildInArea(state, box, (scratch) => {
          const { buildings, lots } = layBuildings(
            scratch,
            random,
            settings,
            townWall,
            squares,
            edgeDistance,
            gardens,
          );
          layInteriors(scratch, random, buildings, interiors);
          openYards(
            scratch,
            random,
            buildings,
            backDoors,
            markHedges(townWall, hedges, box),
            edgeDistance,
          );
          return { buildings, lots };
        });
        plots.push(
          ...laid.lots.map((lot) => ({
            kind: 'lot',
            area: { ...lot, x: lot.x + box.x, y: lot.y + box.y },
          })),
        );
        for (const building of laid.buildings) {
          const shifted = shiftBuilding(building, box.x, box.y);
          coverSquares(rooms, roomShapes, shifted);
          addBuilding(
            { rooms, roomShapes, roomExits, roomGroups, plots },
            shifted,
          );
        }
      }
      return { rooms, roomShapes, roomExits, roomGroups, plots };
    },
  );
}

/** A building moved by `dx` and `dy`, from the coordinates of its area to those of the map. */
function shiftBuilding(
  building: LaidBuilding,
  dx: number,
  dy: number,
): LaidBuilding {
  const shift = <T extends Point>(local: T): T => ({
    ...local,
    x: local.x + dx,
    y: local.y + dy,
  });
  return {
    ...building,
    footprint: shift(building.footprint),
    rooms: building.rooms.map(shift),
    doors: building.doors.map(shift),
    openings: building.openings.map((opening) => ({
      ...opening,
      position: shift(opening.position),
    })),
    ...(building.template && {
      template: {
        ...building.template,
        cellDoors: building.template.cellDoors.map(shift),
        yardDoors: [],
      },
    }),
  };
}

/**
 * Appends a building to the extras: its group, a room of kind
 * `'buildingRoom'` for each of its rooms, with its shape, and an exit for
 * each door, an outer door for the room just inside it, an opening of an
 * inner wall for both rooms beside it.
 */
function addBuilding(added: PlacedBuildings, building: LaidBuilding): void {
  if (building.template) {
    addTemplateBuilding(added, building, building.template);
    return;
  }
  const { rooms, roomShapes, roomExits, roomGroups } = added;
  const first = rooms.length;
  const group = roomGroups.length;
  const inside = (
    box: { x: number; y: number; width: number; height: number },
    { x, y }: Point,
  ) =>
    x >= box.x - 1 &&
    y >= box.y - 1 &&
    x <= box.x + box.width &&
    y <= box.y + box.height;
  // the room inside an outer door is the one whose ring holds it
  const exits = [
    ...building.doors.map((position) => ({
      position,
      rooms: [first + building.rooms.findIndex((box) => inside(box, position))],
      door: true,
    })),
    ...building.openings.map(({ position, rooms: [a, b], door }) => ({
      position,
      rooms: [first + a, first + b],
      door,
    })),
  ];
  roomGroups.push({
    kind: 'building',
    footprint: building.footprint,
    rooms: building.rooms.map((_, index) => first + index),
    doors: building.doors,
    front: building.front,
  });
  building.rooms.forEach((floor, index) => {
    const id = first + index;
    const own = exits.flatMap((exit, at) =>
      exit.rooms.includes(id) ? [{ exit, at: roomExits.length + at }] : [],
    );
    rooms.push({
      id,
      kind: 'buildingRoom',
      ...floor,
      exits: own.map(({ at }) => at),
      exitCount: own.length,
      doorCount: own.filter(({ exit }) => exit.door).length,
      group,
    });
    roomShapes.push(
      createWalledShape(
        floor,
        own.map(({ exit }) => ({ ...exit.position, door: exit.door })),
      ),
    );
  });
  roomExits.push(...exits);
}

/**
 * Takes the tiles of a template that stands in a square out of the square's
 * shape, which is replaced by a copy, since they are no longer the square's
 * floor.
 */
function coverSquares(
  rooms: readonly Room[],
  roomShapes: RoomShape[],
  building: LaidBuilding,
): void {
  const { template, footprint } = building;
  if (!template) {
    return;
  }
  rooms.forEach((room, id) => {
    const shape = roomShapes[id];
    if (room.kind !== 'square' || !shape) {
      return;
    }
    let cells: TemplateCell[][] | undefined;
    template.cells.forEach((row, dy) => {
      row.forEach((cell, dx) => {
        const [x, y] = [footprint.x + dx - shape.x, footprint.y + dy - shape.y];
        if (
          cell !== TemplateCell.Unused &&
          shape.cells[y]?.[x] !== undefined &&
          shape.cells[y][x] !== TemplateCell.Unused
        ) {
          cells ??= shape.cells.map((line) => [...line]);
          (cells[y] as TemplateCell[])[x] = TemplateCell.Unused;
        }
      });
    });
    if (cells) {
      roomShapes[id] = { ...shape, cells };
    }
  });
}

/** Appends a building made from a template: its group, and its one room of kind `'buildingRoom'` with its shape and its exits (see `createTemplateRoom`). */
function addTemplateBuilding(
  added: PlacedBuildings,
  building: LaidBuilding,
  template: NonNullable<LaidBuilding['template']>,
): void {
  const { rooms, roomShapes, roomExits, roomGroups } = added;
  const id = rooms.length;
  const group = roomGroups.length;
  const { room, shape, exits } = createTemplateRoom(
    building,
    template,
    'buildingRoom',
    id,
    roomExits.length,
  );
  roomGroups.push({
    kind: 'building',
    footprint: building.footprint,
    rooms: [id],
    doors: building.doors,
    front: building.front,
  });
  rooms.push({ ...room, group });
  roomShapes.push(shape);
  roomExits.push(...exits);
}

/** The mask of the town walls with the hedges marked as well, for `openYards`. */
function markHedges(
  townWall: Uint8Array,
  hedges: readonly Hedge[],
  box: Area,
): Uint8Array {
  const mask = townWall.slice();
  for (const { x, y } of hedges.flatMap(({ tiles }) => tiles)) {
    const at = (y - box.y) * box.width + x - box.x;
    if (
      x >= box.x &&
      y >= box.y &&
      x < box.x + box.width &&
      y < box.y + box.height &&
      mask[at] === TownWallTile.None
    ) {
      mask[at] = TownWallTile.Hedge;
    }
  }
  return mask;
}

/** The tiles of `box` that are town walls, or gates in them, row by row in the coordinates of the box. */
function maskTownWalls(walls: readonly TownWall[], box: Area): Uint8Array {
  const mask = new Uint8Array(box.width * box.height);
  const mark = (area: Area, value: number, skip?: Area) => {
    for (let y = area.y; y < area.y + area.height; ++y) {
      for (let x = area.x; x < area.x + area.width; ++x) {
        const inBox =
          x >= box.x &&
          y >= box.y &&
          x < box.x + box.width &&
          y < box.y + box.height;
        const skipped =
          skip !== undefined &&
          x >= skip.x &&
          y >= skip.y &&
          x < skip.x + skip.width &&
          y < skip.y + skip.height;
        if (inBox && !skipped) {
          mask[(y - box.y) * box.width + x - box.x] = value;
        }
      }
    }
  };
  for (const wall of walls) {
    mark(wall.area, TownWallTile.Wall, wall.interior);
    for (const gate of wall.gates) {
      mark(gate.area, TownWallTile.Gate);
    }
  }
  return mask;
}
