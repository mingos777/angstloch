import { describe, expect, it } from 'vitest';
import type { Grid } from '../core/grid';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import { step } from '../pipeline/step';
import { layAvenues } from '../planting/lay-avenues';
import { layHedges } from '../planting/lay-hedges';
import type { RoomTemplate } from '../rooms/templates/room-template';
import { TemplateCell } from '../rooms/templates/template-cell';
import { TemplatePlacementError } from '../rooms/templates/template-placement-error';
import { layRoads } from '../streams/lay-roads';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layStreets } from '../town/lay-streets';
import { layTownWall } from '../town/lay-town-wall';
import { placeBuildings } from '../town/place-buildings';
import { placeGraves } from './place-graves';
import type { PlaceGravesOptions } from './place-graves-options';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

const { Floor: F, Wall: W, Door: D, Exit: E } = TemplateCell;

const CHAPEL: RoomTemplate = {
  name: 'chapel',
  rotate: [0, 90, 180, 270],
  cells: [
    [W, W, W, W, W],
    [W, F, F, F, W],
    [W, F, F, F, W],
    [W, F, F, F, W],
    [W, W, D, W, W],
  ],
};

const exactly = (value: number) => ({ min: value, max: value });

const grassMap = () => emptyMap({ width: 80, height: 40, tile: Tile.Grass });

/** Every place of every row filled. */
const FULL: PlaceGravesOptions = { fill: 1, unfinished: 0, trees: 0 };

/** A walled graveyard with its gates shut, and copies of the chapel. */
function churchyard(
  template: Partial<RoomTemplate> = {},
  seed = 1,
  options: PlaceGravesOptions = {},
) {
  return pipeline(
    grassMap(),
    [
      layTownWall(),
      layStreets({ throughGates: false }),
      placeGraves({
        ...FULL,
        templates: [{ ...CHAPEL, ...template }],
        ...options,
      }),
    ],
    { random: mulberry32(seed) },
  );
}

const OUT = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

/** How many tiles of `ground` lie straight ahead of a door before a road, the fewest of any way out; nothing when none leads to one. */
function setbackOf(grid: Grid, door: Point, ground: number) {
  const found = OUT.flatMap(({ x: dx, y: dy }) => {
    let back = 0;
    while (
      (grid.get(
        door.x + dx * (back + 1),
        door.y + dy * (back + 1),
      ) as number) === ground
    ) {
      ++back;
    }
    const beyond = grid.get(door.x + dx * (back + 1), door.y + dy * (back + 1));
    return beyond === Tile.Road ? [back] : [];
  });
  return found.length > 0 ? Math.min(...found) : undefined;
}

describe('placeGraves with templates', () => {
  it('places a chapel with its door on a path, as a room', () => {
    for (const seed of SEEDS) {
      // given
      const template = {};

      // when
      const { grid, rooms, roomShapes, roomExits } = churchyard(template, seed);

      // then
      expect(rooms.length).toBe(1);
      expect(rooms[0]).toMatchObject({
        id: 0,
        kind: 'room',
        template: 0,
        templateName: 'chapel',
        width: 5,
        height: 5,
        exits: [0],
        doorCount: 1,
      });
      expect(rooms[0]?.group).toBeUndefined();
      expect(roomShapes.length).toBe(1);
      const door = roomExits[0]?.position ?? { x: -1, y: -1 };
      expect(grid.get(door.x, door.y)).toBe(Tile.Door);
      expect(setbackOf(grid, door, Tile.Grass)).toBe(0);
    }
  });

  it('keeps the way from the door to the path open over the setback', () => {
    for (const seed of SEEDS) {
      // given
      const template = { setback: exactly(4) };

      // when
      const { grid, roomExits } = churchyard(template, seed, {
        clearance: 0,
      });

      // then
      const door = roomExits[0]?.position ?? { x: -1, y: -1 };
      expect(setbackOf(grid, door, Tile.Grass)).toBe(4);
    }
  });

  it('leaves room for the chapel in the grid, and shifts no other grave', () => {
    for (const seed of SEEDS) {
      // given
      const template = {};

      // when
      const { grid, rooms, graves } = churchyard(template, seed);

      // then
      const [room = { x: 0, y: 0, width: 0, height: 0 }] = rooms;
      expect(graves.length).toBeGreaterThan(0);
      for (const { x, y } of graves) {
        expect(grid.get(x, y)).toBe(Tile.Grave);
        const near =
          x >= room.x - 1 &&
          y >= room.y - 1 &&
          x <= room.x + room.width &&
          y <= room.y + room.height;
        expect(near).toBe(false);
      }
    }
  });

  it('reserves the chapel', () => {
    // given
    const check = step<object, { solid: boolean }>(
      'check',
      { adds: ['solid'] },
      (state) => {
        const [room] = (state as { rooms?: { x: number; y: number }[] })
          .rooms ?? [{ x: 0, y: 0 }];
        const at = (room?.y ?? 0) * state.grid.width + (room?.x ?? 0);
        return { solid: state.reserved[at] === Reserve.Solid };
      },
    );

    // when
    const { solid } = pipeline(
      grassMap(),
      [layStreets(), placeGraves({ templates: [CHAPEL] }), check],
      { random: mulberry32(1) },
    );

    // then
    expect(solid).toBe(true);
  });

  it('keeps every copy a tile off walls, gates, hedges and the edge of the map', () => {
    for (const seed of SEEDS) {
      // given
      const options = {
        templates: [{ ...CHAPEL, count: exactly(2) }],
        clearance: 0,
      };

      // when
      const { rooms, hedges, grid } = pipeline(
        grassMap(),
        [
          layStreets(),
          layHedges({ around: 0.5, tile: 130 }),
          placeGraves(options),
        ],
        { random: mulberry32(seed) },
      );

      // then
      expect(rooms.length).toBe(2);
      const hedged = new Set(
        hedges.flatMap(({ tiles }) => tiles.map(({ x, y }) => [x, y].join())),
      );
      for (const room of rooms) {
        expect(room.x).toBeGreaterThan(0);
        expect(room.y).toBeGreaterThan(0);
        expect(room.x + room.width).toBeLessThan(grid.width);
        expect(room.y + room.height).toBeLessThan(grid.height);
        for (let y = room.y - 1; y <= room.y + room.height; ++y) {
          for (let x = room.x - 1; x <= room.x + room.width; ++x) {
            expect(hedged.has([x, y].join())).toBe(false);
          }
        }
      }
    }
  });

  it('stands behind the trees of an avenue with a setback', () => {
    for (const seed of SEEDS) {
      // given
      const templates = [{ ...CHAPEL, setback: exactly(1) }];

      // when
      const { rooms, avenues, grid } = pipeline(
        grassMap(),
        [layStreets(), layAvenues(), placeGraves({ templates })],
        { random: mulberry32(seed) },
      );

      // then
      expect(rooms.length).toBe(1);
      for (const { x, y } of avenues.flatMap(({ trees }) => trees)) {
        expect(grid.get(x, y)).toBe(Tile.Tree);
      }
    }
  });

  it('stands along a winding road too', () => {
    for (const seed of SEEDS) {
      // given
      const templates = [CHAPEL];

      // when
      const { rooms, graves } = pipeline(
        grassMap(),
        [layRoads(), placeGraves({ templates })],
        { random: mulberry32(seed) },
      );

      // then
      expect(rooms.length).toBe(1);
      expect(graves.length).toBeGreaterThan(0);
    }
  });

  it('follows on from the rooms and exits of the steps before it', () => {
    // given
    const before = [layStreets(), placeBuildings({ fill: 0.2 })] as const;

    // when
    const town = pipeline(grassMap(), [...before], {
      random: mulberry32(3),
    });
    const { rooms, roomShapes, roomExits } = pipeline(
      grassMap(),
      [...before, placeGraves({ templates: [CHAPEL] })],
      { random: mulberry32(3) },
    );

    // then
    const chapel = rooms.at(-1);
    expect(rooms.slice(0, -1)).toEqual(town.rooms);
    expect(chapel).toMatchObject({
      id: town.rooms.length,
      kind: 'room',
      exits: [town.roomExits.length],
    });
    expect(roomExits.at(-1)?.rooms).toEqual([town.rooms.length]);
    expect(roomShapes.length).toBe(rooms.length);
  });

  it('makes an exit a door by the door chance', () => {
    // given
    const cells = CHAPEL.cells.map((row) =>
      row.map((cell) => (cell === D ? E : cell)),
    );

    // when
    const [open, shut] = [0, 1].map(
      (doorChance) => churchyard({ cells }, 1, { doorChance }).roomExits[0],
    );

    // then
    expect(open?.door).toBe(false);
    expect(shut?.door).toBe(true);
  });

  it('keeps to its area', () => {
    for (const seed of SEEDS) {
      // given
      const area = {
        width: exactly(30),
        x: { min: 0, max: 0, anchor: 'left' as const },
      };

      // when
      const { rooms } = pipeline(
        grassMap(),
        [layStreets(), placeGraves({ templates: [CHAPEL], area })],
        { random: mulberry32(seed) },
      );

      // then
      expect(rooms.length).toBe(1);
      expect(rooms.every(({ x, width }) => x + width <= 30)).toBe(true);
    }
  });

  it('throws a TemplatePlacementError when a copy finds no spot', () => {
    // given
    const template = { count: exactly(99) };

    // when
    const run = () => churchyard(template);

    // then
    expect(run).toThrow(TemplatePlacementError);
  });

  it('throws a permanent one for a template bigger than the map', () => {
    // given
    const cells = [
      Array.from({ length: 81 }, () => W),
      Array.from({ length: 81 }, (_, i) => (i === 40 ? D : W)),
    ];
    const run = () => churchyard({ cells, rotate: [0] });

    // when
    const attempt = expect(run);

    // then
    attempt.toThrow(expect.objectContaining({ permanent: true }));
  });

  it.each<Partial<RoomTemplate>>([
    { placement: 'square' },
    { placement: 'inSquare' },
    { clearing: true },
    { setback: { min: -1, max: 0 } },
    { cells: [[W, F, W]] },
  ])('throws a RangeError at once for a template with %j', (fields) => {
    // given
    const make = () => placeGraves({ templates: [{ ...CHAPEL, ...fields }] });

    // when
    const attempt = expect(make);

    // then
    attempt.toThrow(RangeError);
  });

  it('throws a RangeError for a bad door chance', () => {
    // given
    const make = () => placeGraves({ doorChance: 2 });

    // when
    const attempt = expect(make);

    // then
    attempt.toThrow(RangeError);
  });
});
