import { describe, expect, it } from 'vitest';
import { DIRECTIONS } from '../core/directions';
import type { Grid } from '../core/grid';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import { step } from '../pipeline/step';
import { layAvenues } from '../planting/lay-avenues';
import { layHedges } from '../planting/lay-hedges';
import type { Room } from '../rooms/room';
import type { RoomTemplate } from '../rooms/templates/room-template';
import { TemplateCell } from '../rooms/templates/template-cell';
import { TemplatePlacementError } from '../rooms/templates/template-placement-error';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layStreets } from '../town/lay-streets';
import { layTownWall } from '../town/lay-town-wall';
import { placeGraves } from './place-graves';
import { placeTombs } from './place-tombs';
import type { PlaceTombsOptions } from './place-tombs-options';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

const { Floor: F, Wall: W, Door: D } = TemplateCell;

const CHAPEL: RoomTemplate = {
  name: 'chapel',
  rotate: [0, 90, 180, 270],
  cells: [
    [W, W, W, W, W],
    [W, F, F, F, W],
    [W, F, F, F, W],
    [W, W, D, W, W],
  ],
};

const exactly = (value: number) => ({ min: value, max: value });

const grassMap = (width = 80, height = 40) =>
  emptyMap({ width, height, tile: Tile.Grass });

/** A walled graveyard with its gates shut, with tombs and no other graves. */
function churchyard(options: PlaceTombsOptions = {}, seed = 1) {
  return pipeline(
    grassMap(),
    [
      layTownWall(),
      layStreets({ throughGates: false }),
      placeTombs({ count: exactly(4), ...options }),
    ],
    { random: mulberry32(seed) },
  );
}

/** The tiles straight out of a door before a road, the shortest way; nothing when none leads to one. */
function wayOut(grid: Grid, door: Point): Point[] | undefined {
  const ways = DIRECTIONS.flatMap((out) => {
    const way: Point[] = [];
    let at = { x: door.x + out.x, y: door.y + out.y };
    while (grid.get(at.x, at.y) === Tile.Grass) {
      way.push(at);
      at = { x: at.x + out.x, y: at.y + out.y };
    }
    return grid.get(at.x, at.y) === Tile.Road ? [way] : [];
  });
  return ways.sort((a, b) => a.length - b.length)[0];
}

const tilesOf = ({ x, y, width, height }: Room): Point[] =>
  Array.from({ length: width * height }, (_, i) => ({
    x: x + (i % width),
    y: y + Math.floor(i / width),
  }));

const distance = (a: Point, b: Point) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

describe('placeTombs', () => {
  it('builds walled tombs with one door each, as rooms of kind tomb', () => {
    for (const seed of SEEDS) {
      // given
      const options = { burials: 0 };

      // when
      const { grid, rooms, roomShapes, roomExits } = churchyard(options, seed);

      // then
      expect(rooms.length).toBe(4);
      expect(roomShapes.length).toBe(4);
      expect(roomExits.length).toBe(4);
      rooms.forEach((room, id) => {
        expect(room).toMatchObject({
          id,
          kind: 'tomb',
          exits: [id],
          exitCount: 1,
          doorCount: 1,
        });
        expect(roomExits[id]).toMatchObject({ rooms: [id], door: true });
        const door = roomExits[id]?.position;
        for (let y = room.y - 1; y <= room.y + room.height; ++y) {
          for (let x = room.x - 1; x <= room.x + room.width; ++x) {
            const inside =
              x >= room.x &&
              y >= room.y &&
              x < room.x + room.width &&
              y < room.y + room.height;
            const expected =
              x === door?.x && y === door.y
                ? Tile.Door
                : inside
                  ? Tile.Floor
                  : Tile.Wall;
            expect(grid.get(x, y)).toBe(expected);
          }
        }
      });
    }
  });

  it('stands every tomb back from its path by the setback', () => {
    for (const setback of [0, 1, 3]) {
      for (const seed of SEEDS) {
        // given
        const options = { setback: exactly(setback) };

        // when
        const { grid, roomExits } = churchyard(options, seed);

        // then
        expect(
          roomExits.map(({ position }) => wayOut(grid, position)?.length),
        ).toEqual([setback, setback, setback, setback]);
      }
    }
  });

  it('takes the width along the path and the depth away from it', () => {
    for (const seed of SEEDS) {
      // given
      const options = { width: exactly(7), depth: exactly(4) };

      // when
      const { rooms, roomExits } = churchyard(options, seed);

      // then
      for (const [id, room] of rooms.entries()) {
        const door = roomExits[id]?.position ?? { x: 0, y: 0 };
        const upright = door.y < room.y || door.y >= room.y + room.height;
        expect(upright ? room.width : room.height).toBe(5);
        expect(upright ? room.height : room.width).toBe(2);
        // the door is in the middle
        expect(upright ? door.x - room.x : door.y - room.y).toBe(2);
      }
    }
  });

  it('lays graves along the inner walls, none beside another or inside the door', () => {
    for (const seed of SEEDS) {
      // given
      const options = {
        burials: 1,
        width: { min: 4, max: 8 },
        depth: { min: 4, max: 7 },
      };

      // when
      const { grid, rooms, roomExits, graves } = churchyard(options, seed);

      // then
      expect(graves.length).toBeGreaterThan(0);
      for (const grave of graves) {
        expect(grid.get(grave.x, grave.y)).toBe(Tile.Grave);
        expect(graves.some((other) => distance(grave, other) === 1)).toBe(
          false,
        );
        expect(
          roomExits.some(({ position }) => distance(grave, position) === 1),
        ).toBe(false);
        const room = rooms.find((candidate) =>
          tilesOf(candidate).some((tile) => distance(tile, grave) === 0),
        );
        expect(room).toBeDefined();
        if (room) {
          expect(
            grave.x === room.x ||
              grave.y === room.y ||
              grave.x === room.x + room.width - 1 ||
              grave.y === room.y + room.height - 1,
          ).toBe(true);
        }
      }
    }
  });

  it.each([
    [3, 8],
    [4, 4],
    [5, 5],
    [8, 3],
    [9, 7],
  ])(
    'keeps every grave of a tomb of %i by %i within reach of the door',
    (width, depth) => {
      for (const seed of SEEDS) {
        // given
        const options = {
          burials: 1,
          count: exactly(1),
          width: exactly(width),
          depth: exactly(depth),
        };

        // when
        const { grid, rooms, roomExits, graves } = churchyard(options, seed);

        // then
        const [room] = rooms;
        const door = roomExits[0]?.position ?? { x: 0, y: 0 };
        const floor = room ? tilesOf(room) : [];
        const reached: Point[] = [door];
        for (const at of reached) {
          for (const tile of floor) {
            if (
              distance(at, tile) === 1 &&
              grid.get(tile.x, tile.y) === Tile.Floor &&
              !reached.some((other) => distance(other, tile) === 0)
            ) {
              reached.push(tile);
            }
          }
        }
        expect(graves.length).toBeGreaterThan(0);
        for (const grave of graves) {
          expect(reached.some((tile) => distance(tile, grave) === 1)).toBe(
            true,
          );
        }
      }
    },
  );

  it('lays a grave in the only tile of the smallest tomb', () => {
    // given
    const options = { burials: 1, width: exactly(3), depth: exactly(3) };

    // when
    const { rooms, graves } = churchyard(options);

    // then
    expect(graves).toEqual(rooms.map(({ x, y }) => ({ x, y })));
  });

  it('lays no graves with burials at 0, and a tile of its own', () => {
    // given
    const none = { burials: 0 };
    const own = { burials: 1, tile: 130 };

    // when
    const [empty, full] = [churchyard(none), churchyard(own)];

    // then
    expect(empty.graves).toEqual([]);
    expect(full.graves.length).toBeGreaterThan(0);
    for (const { x, y } of full.graves) {
      expect(full.grid.get(x, y)).toBe(130);
    }
  });

  it('keeps every tomb a tile off walls, hedges, other tombs and the edge of the map', () => {
    for (const seed of SEEDS) {
      // given
      const options = { count: exactly(6) };

      // when
      const { grid, rooms, hedges } = pipeline(
        grassMap(),
        [
          layStreets(),
          layAvenues({ roads: 'main' }),
          layHedges({ around: 0.3, tile: 130 }),
          placeTombs(options),
        ],
        { random: mulberry32(seed) },
      );

      // then
      const hedged = new Set(
        hedges.flatMap(({ tiles }) => tiles.map(({ x, y }) => [x, y].join())),
      );
      expect(rooms.length).toBeGreaterThan(0);
      for (const room of rooms) {
        const [left, top] = [room.x - 2, room.y - 2];
        const [right, bottom] = [
          room.x + room.width + 1,
          room.y + room.height + 1,
        ];
        expect(left).toBeGreaterThanOrEqual(0);
        expect(top).toBeGreaterThanOrEqual(0);
        expect(right).toBeLessThan(grid.width);
        expect(bottom).toBeLessThan(grid.height);
        for (let y = top; y <= bottom; ++y) {
          for (let x = left; x <= right; ++x) {
            const isRing =
              x === left || x === right || y === top || y === bottom;
            expect(hedged.has([x, y].join())).toBe(false);
            expect(isRing && grid.get(x, y) === Tile.Wall).toBe(false);
          }
        }
      }
    }
  });

  it('leaves out the tombs that find no spot', () => {
    // given
    const options = { count: exactly(500) };

    // when
    const { rooms, attempts } = churchyard(options);

    // then
    expect(rooms.length).toBeGreaterThan(10);
    expect(rooms.length).toBeLessThan(500);
    expect(attempts).toBe(1);
  });

  it('builds a tomb as small as it may be where a larger one finds no spot', () => {
    // given a strip of ground 4 tiles deep between the path and the edge
    const path = step('path', {}, ({ grid }) => {
      for (let x = 0; x < grid.width; ++x) {
        grid.set(x, 4, Tile.Road);
      }
      return {};
    });

    // when
    const { rooms } = pipeline(
      grassMap(20, 5),
      [
        path,
        placeTombs({
          count: exactly(1),
          width: { min: 3, max: 30 },
          depth: exactly(3),
          setback: exactly(0),
        }),
      ],
      { random: () => 0.99 },
    );

    // then
    expect(rooms).toMatchObject([{ width: 1, height: 1 }]);
  });

  it('builds none on a map without paths', () => {
    // given
    const map = grassMap();

    // when
    const { rooms, graves } = pipeline(map, [placeTombs()], {
      random: mulberry32(1),
    });

    // then
    expect(rooms).toEqual([]);
    expect(graves).toEqual([]);
  });

  it('reserves the tombs, and leaves the graves of placeGraves room round them', () => {
    for (const seed of SEEDS) {
      // given
      const check = step<{ rooms: Room[] }, { solid: boolean }>(
        'check',
        { needs: ['rooms'], adds: ['solid'] },
        ({ rooms, reserved, grid }) => ({
          solid: rooms
            .flatMap(tilesOf)
            .every(
              ({ x, y }) => reserved[y * grid.width + x] === Reserve.Solid,
            ),
        }),
      );

      // when
      const { grid, solid, rooms, roomExits, graves } = pipeline(
        grassMap(),
        [
          layTownWall(),
          layStreets({ throughGates: false }),
          placeTombs({ count: exactly(4), setback: exactly(4), burials: 1 }),
          placeGraves({ fill: 1, unfinished: 0, clearance: 1 }),
          check,
        ],
        { random: mulberry32(seed) },
      );

      // then
      expect(solid).toBe(true);
      expect(rooms.length).toBe(4);
      const inside = new Set(
        rooms.flatMap(tilesOf).map(({ x, y }) => [x, y].join()),
      );
      expect(graves.some(({ x, y }) => inside.has([x, y].join()))).toBe(true);
      expect(graves.some(({ x, y }) => !inside.has([x, y].join()))).toBe(true);
      // the whole way from the door to the path stays clear
      for (const { position } of roomExits) {
        expect(wayOut(grid, position)?.length).toBe(4);
      }
    }
  });

  it('places its templates first, as rooms of kind room', () => {
    for (const seed of SEEDS) {
      // given
      const options = { templates: [CHAPEL], count: exactly(2) };

      // when
      const { rooms, roomExits } = churchyard(options, seed);

      // then
      expect(rooms.map(({ kind }) => kind)).toEqual(['room', 'tomb', 'tomb']);
      expect(rooms[0]).toMatchObject({ template: 0, templateName: 'chapel' });
      expect(rooms[1]?.template).toBeUndefined();
      expect(roomExits.map((exit) => exit.rooms)).toEqual([[0], [1], [2]]);
    }
  });

  it('throws a TemplatePlacementError for a template that finds no spot', () => {
    // given
    const options = { templates: [{ ...CHAPEL, count: exactly(99) }] };

    // when
    const run = () => churchyard(options);

    // then
    expect(run).toThrow(TemplatePlacementError);
  });

  it('keeps to its area', () => {
    for (const seed of SEEDS) {
      // given
      const area = {
        width: exactly(30),
        x: { min: 0, max: 0, anchor: 'left' as const },
      };

      // when
      const { rooms } = churchyard({ area }, seed);

      // then
      expect(rooms.length).toBeGreaterThan(0);
      expect(rooms.every(({ x, width }) => x + width < 30)).toBe(true);
    }
  });

  it.each<PlaceTombsOptions>([
    { count: { min: -1, max: 1 } },
    { width: exactly(2) },
    { depth: exactly(2) },
    { setback: exactly(-1) },
    { burials: 2 },
    { tile: 256 },
    { doorChance: -1 },
    { templates: [{ ...CHAPEL, placement: 'square' }] },
  ])('throws a RangeError at once for a bad option: %j', (options) => {
    // given
    const make = () => placeTombs(options);

    // when
    const attempt = expect(make);

    // then
    attempt.toThrow(RangeError);
  });

  it('throws a RangeError for an area larger than the map', () => {
    // given
    const options = { area: { width: exactly(81) } };

    // when
    const run = () => churchyard(options);

    // then
    expect(run).toThrow(RangeError);
  });
});
