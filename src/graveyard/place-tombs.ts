import type { Area } from '../core/area';
import { assertFraction } from '../core/assert-fraction';
import { assertRange } from '../core/assert-range';
import { assertTile } from '../core/assert-tile';
import type { Point } from '../core/point';
import { randomInt } from '../core/random-int';
import { Tile } from '../core/tile';
import { assertAreaSpec } from '../pipeline/assert-area-spec';
import type { MapStep } from '../pipeline/map-step';
import { placeAreas } from '../pipeline/place-areas';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import type { Hedge } from '../planting/hedge';
import { createWalledShape } from '../rooms/create-walled-shape';
import type { RoomTemplate } from '../rooms/templates/room-template';
import { TemplateCell } from '../rooms/templates/template-cell';
import { TemplatePlacementError } from '../rooms/templates/template-placement-error';
import type { LaidBuilding } from '../town/lay-buildings';
import { assertPathTemplate } from './assert-path-template';
import { createClearCheck } from './create-clear-check';
import { findBurialSpots } from './find-burial-spots';
import { layPathBuildings } from './lay-path-buildings';
import { layPathTemplates } from './lay-path-templates';
import type { PlaceTombsOptions } from './place-tombs-options';
import type { PlacedRooms } from './placed-rooms';

/** What `placeTombs` uses from the steps before it. */
type TombsIn = Partial<PlacedRooms & { hedges: Hedge[]; graves: Point[] }>;

/** What `placeTombs` adds. */
type TombsOut = PlacedRooms & { graves: Point[] };

/**
 * A step that places tombs along the paths, which are all the `Road` tiles of
 * the map: small buildings of `Wall` round one room of `Floor`, with a `Door`
 * in the middle of the wall that faces a path, `setback` tiles of open ground
 * away. Inside, graves lie along the walls (`burials`), none beside another,
 * each within reach of the door. A grave of `placeGraves` is a single tile on
 * open ground; a tomb is a building that holds some.
 *
 * Tombs stand on free ground, a tile off each other, walls, buildings, hedges
 * and the edge of the map, and out of the way of doors, gates and openings. One
 * that finds no spot is tried again as small as the options allow, and then
 * left out. The `templates` come first (see `layPathTemplates`); a copy with no
 * spot throws a `TemplatePlacementError`, which `pipeline` answers with a new
 * map.
 *
 * Every tomb is reserved, and is a room of kind `'tomb'` in `rooms`, its shape
 * in `roomShapes` and its door in `roomExits`; a template is one of kind
 * `'room'`. The graves inside go to `graves`. All are appended to those of the
 * steps before it. Run it before `placeGraves`, whose graves leave room for the
 * tombs. Throws a `RangeError` at once for a bad option.
 */
export function placeTombs(
  options: PlaceTombsOptions = {},
): MapStep<TombsIn, TombsOut> {
  const {
    count = { min: 1, max: 4 },
    width = { min: 3, max: 6 },
    depth = { min: 3, max: 5 },
    setback = { min: 0, max: 2 },
    burials = 0.7,
    tile = Tile.Grave,
    templates = [],
    doorChance = 0.5,
    area = {},
  } = options;
  assertRange('count', count, 0);
  assertRange('width', width, 3);
  assertRange('depth', depth, 3);
  assertRange('setback', setback, 0);
  assertFraction('burials', burials);
  assertTile('tile', tile);
  templates.forEach(assertPathTemplate);
  assertFraction('doorChance', doorChance);

  return step<TombsIn, TombsOut>(
    'placeTombs',
    {
      adds: ['graves', 'rooms', 'roomShapes', 'roomExits'],
      validate: ({ grid }) => {
        assertAreaSpec(area, undefined, grid.width, grid.height);
      },
    },
    (state, { random }) => {
      const placed: PlacedRooms = {
        rooms: [...(state.rooms ?? [])],
        roomShapes: [...(state.roomShapes ?? [])],
        roomExits: [...(state.roomExits ?? [])],
      };
      const graves = [...(state.graves ?? [])];
      const isClear = createClearCheck(state, state.hedges ?? []);
      for (const box of placeAreas(state, random, area, undefined, {
        overlap: true,
        step: 'placeTombs',
      })) {
        const rules = { area: box, isClear };
        layPathTemplates(state, random, templates, doorChance, rules, placed);

        /** Builds a tomb, or nothing where it finds no spot. */
        const build = (template: RoomTemplate): LaidBuilding | undefined => {
          try {
            return layPathBuildings(state, random, [template], 1, rules)[0];
          } catch (error) {
            if (error instanceof TemplatePlacementError) {
              return undefined;
            }
            throw error;
          }
        };
        const tombs = randomInt(random, count.min, count.max);
        for (let i = 0; i < tombs; ++i) {
          const tomb =
            build({
              ...designTomb(
                randomInt(random, width.min, width.max),
                randomInt(random, depth.min, depth.max),
              ),
              setback,
            }) ??
            build({
              ...designTomb(width.min, depth.min),
              setback: { min: setback.min, max: setback.min },
            });
          if (!tomb) {
            break;
          }
          addTomb(placed, tomb);
          for (const spot of findBurialSpots(tomb)) {
            if (random() < burials) {
              stampTile(state, spot.x, spot.y, tile);
              graves.push(spot);
            }
          }
        }
      }
      return { ...placed, graves };
    },
  );
}

/** A tomb as a template: a ring of wall round its floor, with a door in the middle of its front. */
function designTomb(width: number, depth: number): RoomTemplate {
  const door = Math.floor((width - 1) / 2);
  return {
    rotate: [0, 90, 180, 270],
    // where the middle lies between two tiles, the door is on either
    mirror: width % 2 === 0,
    cells: Array.from({ length: depth }, (_, y) =>
      Array.from({ length: width }, (__, x) => {
        if (y === depth - 1 && x === door) {
          return TemplateCell.Door;
        }
        return x > 0 && y > 0 && x < width - 1 && y < depth - 1
          ? TemplateCell.Floor
          : TemplateCell.Wall;
      }),
    ),
  };
}

/** Appends a tomb as a room of kind `'tomb'`, with its floor, its shape and its door. */
function addTomb(placed: PlacedRooms, { footprint, doors }: LaidBuilding) {
  const id = placed.rooms.length;
  const floor: Area = {
    x: footprint.x + 1,
    y: footprint.y + 1,
    width: footprint.width - 2,
    height: footprint.height - 2,
  };
  placed.rooms.push({
    id,
    kind: 'tomb',
    ...floor,
    exits: doors.map((_, index) => placed.roomExits.length + index),
    exitCount: doors.length,
    doorCount: doors.length,
  });
  placed.roomShapes.push(createWalledShape(floor, doors));
  placed.roomExits.push(
    ...doors.map((position) => ({ position, rooms: [id], door: true })),
  );
}
