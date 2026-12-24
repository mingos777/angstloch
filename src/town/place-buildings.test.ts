import { describe, expect, it } from 'vitest';
import type { Area } from '../core/area';
import type { Grid } from '../core/grid';
import { Tile } from '../core/tile';
import type { TileValue } from '../core/tile-value';
import { openExits } from '../exits/open-exits';
import { emptyMap } from '../pipeline/empty-map';
import { labelPieces } from '../pipeline/label-pieces';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import type { BuildingGroup } from '../rooms/building-group';
import type { RoomGroup } from '../rooms/room-group';
import { plantTrees } from '../forest/plant-trees';
import { layRoads } from '../streams/lay-roads';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layStreets } from './lay-streets';
import { placeBuildings } from './place-buildings';
import { placeSquares } from './place-squares';
import { layTownWall } from './lay-town-wall';
import type { PlaceBuildingsOptions } from './place-buildings-options';

const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);

/** A room size that never splits a building. */
const ONE_ROOM = { min: 1, max: 99 };

const grassMap = () => emptyMap({ width: 80, height: 40, tile: Tile.Grass });

function town(options: PlaceBuildingsOptions = {}, seed = 1) {
  const result = pipeline(grassMap(), [layStreets(), placeBuildings(options)], {
    random: mulberry32(seed),
  });
  return { ...result, buildings: buildingsOf(result.roomGroups) };
}

function buildingsOf(groups: readonly RoomGroup[]): BuildingGroup[] {
  return groups.flatMap((group) => (group.kind === 'building' ? [group] : []));
}

function tilesOf({ x, y, width, height }: Area): [number, number][] {
  return Array.from({ length: width * height }, (_, i) => [
    x + (i % width),
    y + Math.floor(i / width),
  ]);
}

/** Whether the two boxes share at least one tile. */
function overlap(a: Area, b: Area): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  );
}

const grown = (box: Area): Area => ({
  x: box.x - 1,
  y: box.y - 1,
  width: box.width + 2,
  height: box.height + 2,
});

/** The tiles between a box and the nearest edge of the 80 by 40 map. */
const edgeGap = ({ x, y, width, height }: Area): number =>
  Math.min(x, y, 80 - x - width, 40 - y - height);

/** The tile one step out of the front of a building from its door. */
function outside(grid: Grid, building: BuildingGroup, steps: number): Tile {
  const door = building.doors[0] ?? { x: -1, y: -1 };
  const { dx, dy } = {
    top: { dx: 0, dy: -1 },
    right: { dx: 1, dy: 0 },
    bottom: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
  }[building.front];
  return grid.get(door.x + dx * steps, door.y + dy * steps);
}

describe('placeBuildings', () => {
  it('builds along the streets of a town', () => {
    // given
    const options = {};

    // when
    const { buildings } = town(options);

    // then
    expect(buildings.length).toBeGreaterThan(20);
  });

  it('makes every building a ring of wall round floor, with its doors in the ring', () => {
    for (const seed of SEEDS) {
      // given
      const options = { roomSize: ONE_ROOM };

      // when
      const { grid, buildings } = town(options, seed);

      // then
      for (const building of buildings) {
        const { x, y, width, height } = building.footprint;
        for (const [tx, ty] of tilesOf(building.footprint)) {
          const ring =
            tx === x ||
            ty === y ||
            tx === x + width - 1 ||
            ty === y + height - 1;
          const isDoor = building.doors.some(
            (door) => tx === door.x && ty === door.y,
          );
          expect(grid.get(tx, ty)).toBe(
            isDoor ? Tile.Door : ring ? Tile.Wall : Tile.Floor,
          );
        }
      }
    }
  });

  it('opens every front door onto the road, or onto ground right by it', () => {
    for (const seed of SEEDS) {
      // given
      const options = {};

      // when
      const { grid, buildings } = town(options, seed);

      // then
      for (const building of buildings) {
        const next = outside(grid, building, 1);
        expect(
          next === Tile.Road ||
            (next === Tile.Grass && outside(grid, building, 2) === Tile.Road),
        ).toBe(true);
      }
    }
  });

  it('opens every front door straight onto the road without setbacks', () => {
    for (const seed of SEEDS) {
      // given
      const options = { setbackChance: 0 };

      // when
      const { grid, buildings } = town(options, seed);

      // then
      const onRoad = buildings.filter(
        (building) => outside(grid, building, 1) === Tile.Road,
      );
      expect(onRoad.length).toBe(buildings.length);
    }
  });

  it('keeps free-standing buildings a tile apart', () => {
    for (const seed of SEEDS) {
      // given
      const options = { joined: 0 };

      // when
      const { buildings } = town(options, seed);

      // then
      buildings.forEach((a, i) => {
        buildings.slice(i + 1).forEach((b) => {
          expect(overlap(grown(a.footprint), b.footprint)).toBe(false);
        });
      });
    }
  });

  it('joins buildings in rows by sharing a side wall', () => {
    // given
    const options = { joined: 1 };

    // when
    const { buildings } = town(options);

    // then
    const shared = buildings.filter((a, i) =>
      buildings.slice(i + 1).some((b) => overlap(a.footprint, b.footprint)),
    );
    expect(shared.length).toBeGreaterThan(5);
  });

  it('shares no more than a wall between two buildings', () => {
    for (const seed of SEEDS) {
      // given
      const options = { joined: 1 };

      // when
      const { grid, buildings } = town(options, seed);

      // then
      buildings.forEach((a, i) => {
        buildings.slice(i + 1).forEach((b) => {
          for (const [x, y] of tilesOf(a.footprint)) {
            const inB =
              x >= b.footprint.x &&
              x < b.footprint.x + b.footprint.width &&
              y >= b.footprint.y &&
              y < b.footprint.y + b.footprint.height;
            if (inB) {
              expect(grid.get(x, y)).toBe(Tile.Wall);
            }
          }
        });
      });
    }
  });

  it('keeps the buildings within the drawn sizes', () => {
    for (const seed of SEEDS) {
      // given
      const options = {
        frontage: { min: 4, max: 6 },
        depth: { min: 3, max: 5 },
      };

      // when
      const { buildings } = town(options, seed);

      // then
      for (const { footprint, front } of buildings) {
        const along =
          front === 'top' || front === 'bottom'
            ? footprint.width
            : footprint.height;
        const back =
          front === 'top' || front === 'bottom'
            ? footprint.height
            : footprint.width;
        expect(along).toBeGreaterThanOrEqual(4);
        expect(along).toBeLessThanOrEqual(6);
        expect(back).toBeGreaterThanOrEqual(3);
        expect(back).toBeLessThanOrEqual(5);
      }
    }
  });

  it('reserves every tile of a building', () => {
    // given
    const options = {};

    // when
    const { reserved, grid, buildings } = town(options);

    // then
    for (const { footprint } of buildings) {
      for (const [x, y] of tilesOf(footprint)) {
        expect(reserved[y * grid.width + x]).toBe(Reserve.Solid);
      }
    }
  });

  it('lists each building as a group with one room and its front door', () => {
    // given
    const options = { roomSize: ONE_ROOM, backDoors: 0 };

    // when
    const { rooms, roomExits, roomGroups, roomShapes } = town(options);

    // then
    expect(rooms.length).toBe(roomGroups.length);
    expect(roomShapes.length).toBe(rooms.length);
    rooms.forEach((room) => {
      const group = roomGroups[room.group ?? -1] as BuildingGroup;
      expect(room.kind).toBe('buildingRoom');
      expect(group.rooms).toEqual([room.id]);
      expect(room.exits.map((exit) => roomExits[exit])).toEqual(
        group.doors.map((position) => ({
          position,
          rooms: [room.id],
          door: true,
        })),
      );
    });
  });

  it('leaves no ground beside a building that the roads do not reach', () => {
    for (const seed of SEEDS) {
      for (const joined of [0.7, 1]) {
        // given
        const options = { joined };

        // when
        const { grid, buildings } = town(options, seed);

        // then
        const piece = labelPieces(grid);
        const reached = new Set<number>();
        for (const [x, y] of tilesOf({ x: 0, y: 0, width: 80, height: 40 })) {
          if (grid.get(x, y) === Tile.Road) {
            reached.add(piece[y * 80 + x] ?? 0);
          }
        }
        for (const { footprint } of buildings) {
          for (const [x, y] of tilesOf(grown(footprint))) {
            const label = piece[y * 80 + x] ?? 0;
            if (grid.inBounds(x, y) && label !== 0) {
              expect(
                reached.has(label),
                `seed ${String(seed)} at ${String(x)},${String(y)}`,
              ).toBe(true);
            }
          }
        }
      }
    }
  });

  it('gives every building a back door at backDoors 1, where one fits', () => {
    // given
    const options = { backDoors: 1, joined: 0 };

    // when
    const { buildings } = town(options);

    // then
    const withBack = buildings.filter(({ doors }) => doors.length > 1);
    expect(withBack.length).toBeGreaterThan(buildings.length / 2);
  });

  it('gives free-standing buildings no door but the front one at backDoors 0', () => {
    for (const seed of SEEDS) {
      // given
      const options = { backDoors: 0, joined: 0 };

      // when
      const { buildings } = town(options, seed);

      // then
      expect(buildings.every(({ doors }) => doors.length === 1)).toBe(true);
    }
  });

  it('opens every door between the floor and open ground', () => {
    for (const seed of SEEDS) {
      // given
      const options = { joined: 1, backDoors: 0.5 };

      // when
      const { grid, buildings } = town(options, seed);

      // then
      for (const { doors, footprint } of buildings) {
        for (const door of doors) {
          const around = [
            [door.x - 1, door.y],
            [door.x + 1, door.y],
            [door.x, door.y - 1],
            [door.x, door.y + 1],
          ] as const;
          const tiles = around.map(([x, y]) => grid.get(x, y));
          expect(
            tiles.filter((tile) => tile === Tile.Floor).length,
          ).toBeGreaterThan(0);
          expect(
            around.some(
              ([x, y]) =>
                (x < footprint.x ||
                  y < footprint.y ||
                  x >= footprint.x + footprint.width ||
                  y >= footprint.y + footprint.height) &&
                grid.get(x, y) !== Tile.Wall,
            ),
          ).toBe(true);
        }
      }
    }
  });

  it('lists every outer door as an exit of the one room inside it', () => {
    for (const seed of SEEDS) {
      // given
      const options = { backDoors: 1 };

      // when
      const { rooms, roomExits, buildings } = town(options, seed);

      // then
      for (const building of buildings) {
        for (const door of building.doors) {
          const exit = roomExits.find(
            ({ position }) => position.x === door.x && position.y === door.y,
          );
          const room = rooms[exit?.rooms[0] ?? -1];
          expect(exit?.rooms.length).toBe(1);
          expect(exit?.door).toBe(true);
          expect(building.rooms).toContain(room?.id);
          // the door is in the ring round the room's floor
          expect(
            room && overlap(grown(room), { ...door, width: 1, height: 1 }),
          ).toBe(true);
        }
      }
    }
  });

  it('splits a building into rooms when a side of its floor is longer than roomSize.max', () => {
    // given
    const options = { roomSize: { min: 2, max: 3 } };

    // when
    const { buildings } = town(options);

    // then
    expect(buildings.some(({ rooms }) => rooms.length > 1)).toBe(true);
  });

  it('leaves no room with a side shorter than roomSize.min', () => {
    for (const seed of SEEDS) {
      // given
      const options = { roomSize: { min: 2, max: 3 } };

      // when
      const { rooms } = town(options, seed);

      // then
      for (const room of rooms) {
        expect(Math.min(room.width, room.height)).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('lays floor in every room, inside the walls of its building', () => {
    for (const seed of SEEDS) {
      // given
      const options = { roomSize: { min: 1, max: 2 } };

      // when
      const { grid, rooms, roomGroups } = town(options, seed);

      // then
      for (const room of rooms) {
        const { footprint } = roomGroups[room.group ?? -1] as BuildingGroup;
        for (const [x, y] of tilesOf(room)) {
          expect(grid.get(x, y)).toBe(Tile.Floor);
        }
        expect(room.x).toBeGreaterThan(footprint.x);
        expect(room.y).toBeGreaterThan(footprint.y);
        expect(room.x + room.width).toBeLessThan(footprint.x + footprint.width);
        expect(room.y + room.height).toBeLessThan(
          footprint.y + footprint.height,
        );
      }
    }
  });

  it('joins every room of a building to every other inside it', () => {
    for (const seed of SEEDS) {
      // given
      const options = { roomSize: { min: 1, max: 2 }, doorChance: 0.5 };

      // when
      const { grid, buildings } = town(options, seed);

      // then
      for (const { footprint } of buildings) {
        // the tiles inside the outer walls that are not wall
        const open = new Set(
          tilesOf({
            x: footprint.x + 1,
            y: footprint.y + 1,
            width: footprint.width - 2,
            height: footprint.height - 2,
          })
            .filter(([x, y]) => grid.get(x, y) !== Tile.Wall)
            .map(([x, y]) => y * 80 + x),
        );
        const [first] = open;
        const seen = new Set([first]);
        for (const queue = [first as number]; queue.length > 0;) {
          const at = queue.pop() as number;
          for (const next of [at - 1, at + 1, at - 80, at + 80]) {
            if (open.has(next) && !seen.has(next)) {
              seen.add(next);
              queue.push(next);
            }
          }
        }
        expect(seen.size).toBe(open.size);
      }
    }
  });

  it('lists the opening of every inner wall as an exit of the two rooms beside it', () => {
    // given
    const options = { roomSize: { min: 1, max: 2 } };

    // when
    const { grid, rooms, roomExits } = town(options);

    // then
    const inner = roomExits.filter((exit) => exit.rooms.length === 2);
    expect(inner.length).toBeGreaterThan(0);
    for (const exit of inner) {
      const { x, y } = exit.position;
      expect(grid.get(x, y)).toBe(exit.door ? Tile.Door : Tile.Floor);
      for (const id of exit.rooms) {
        const room = rooms[id];
        expect(room?.exits.some((at) => roomExits[at] === exit)).toBe(true);
      }
    }
  });

  it('makes every inner opening a door at doorChance 1, and none at 0', () => {
    for (const doorChance of [0, 1]) {
      // given
      const options = { roomSize: { min: 1, max: 2 }, doorChance };

      // when
      const { roomExits } = town(options);

      // then
      const inner = roomExits.filter((exit) => exit.rooms.length === 2);
      expect(inner.every(({ door }) => door === (doorChance === 1))).toBe(true);
    }
  });

  it('counts the doors of each room apart from its plain openings', () => {
    // given
    const options = { roomSize: { min: 1, max: 2 } };

    // when
    const { rooms, roomExits } = town(options);

    // then
    for (const room of rooms) {
      const own = room.exits.map((at) => roomExits[at]);
      expect(room.exitCount).toBe(own.length);
      expect(room.doorCount).toBe(own.filter((exit) => exit?.door).length);
    }
  });

  it('throws a RangeError for a room size below 1', () => {
    // given
    const options = { roomSize: { min: 0, max: 3 } };

    // when
    const make = () => placeBuildings(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for a door chance above 1', () => {
    // given
    const options = { doorChance: 1.5 };

    // when
    const make = () => placeBuildings(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for a back door chance above 1', () => {
    // given
    const options = { backDoors: 1.5 };

    // when
    const make = () => placeBuildings(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('builds along the roads of layRoads, over trees, for a village', () => {
    // given
    const options = { joined: 0 };

    // when
    const { roomGroups } = pipeline(
      grassMap(),
      [plantTrees(), layRoads(), placeBuildings(options)],
      { random: mulberry32(1) },
    );

    // then
    expect(buildingsOf(roomGroups).length).toBeGreaterThan(5);
  });

  it('builds round a square, with doors onto it', () => {
    // given
    const options = {};

    // when
    const { rooms, roomGroups } = pipeline(
      grassMap(),
      [placeSquares(), layStreets(), placeBuildings(options)],
      { random: mulberry32(1) },
    );

    // then
    const square = rooms.find(({ kind }) => kind === 'square');
    const onSquare = buildingsOf(roomGroups).filter(({ doors }) =>
      doors.some(
        (door) =>
          square !== undefined &&
          overlap(grown({ ...door, width: 1, height: 1 }), square),
      ),
    );
    expect(onSquare.length).toBeGreaterThan(0);
  });

  it('makes the same map at fill 1 as without it', () => {
    // given
    const options = { fill: 1 };

    // when
    const { grid } = town(options);

    // then
    expect(grid.toString()).toBe(town().grid.toString());
  });

  it('leaves every plot as it was at fill 0', () => {
    // given
    const options = { fill: 0 };

    // when
    const { grid, buildings } = town(options);

    // then
    const streets = pipeline(grassMap(), [layStreets()], {
      random: mulberry32(1),
    });
    expect(buildings).toEqual([]);
    expect(grid.toString()).toBe(streets.grid.toString());
  });

  it('builds fewer buildings at a lower fill', () => {
    // given
    const count = (fill: number) =>
      SEEDS.reduce(
        (sum, seed) => sum + town({ fill }, seed).buildings.length,
        0,
      );

    // when
    const full = count(1);
    const half = count(0.5);

    // then
    expect(half).toBeLessThan(full * 0.75);
    expect(half).toBeGreaterThan(full * 0.25);
  });

  it('breaks rows of joined buildings at empty plots', () => {
    // given
    const joinedShare = (fill: number) => {
      let joined = 0;
      let all = 0;
      for (const seed of SEEDS) {
        const { buildings } = town({ fill, joined: 1 }, seed);
        all += buildings.length;
        joined += buildings.filter((a) =>
          buildings.some((b) => a !== b && overlap(a.footprint, b.footprint)),
        ).length;
      }
      return joined / all;
    };

    // when
    const full = joinedShare(1);
    const half = joinedShare(0.5);

    // then
    expect(half).toBeLessThan(full);
  });

  it('throws a RangeError for a fill above 1', () => {
    // given
    const options = { fill: 1.1 };

    // when
    const make = () => placeBuildings(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('keeps a tile clear of the edge of the map by default', () => {
    for (const seed of SEEDS) {
      // given
      const options = {};

      // when
      const { buildings } = town(options, seed);

      // then
      for (const { footprint } of buildings) {
        expect(edgeGap(footprint), `seed ${String(seed)}`).toBeGreaterThan(0);
      }
    }
  });

  it('keeps margin tiles clear of the edge of the map', () => {
    for (const seed of SEEDS) {
      // given
      const options = { margin: 3 };

      // when
      const { buildings } = town(options, seed);

      // then
      for (const { footprint } of buildings) {
        expect(edgeGap(footprint), `seed ${String(seed)}`).toBeGreaterThan(2);
      }
    }
  });

  it('lets buildings stand on the edge of the map at margin 0', () => {
    // given
    const options = { margin: 0 };

    // when
    const onEdge = SEEDS.flatMap(
      (seed) => town(options, seed).buildings,
    ).filter(({ footprint }) => edgeGap(footprint) === 0);

    // then
    expect(onEdge.length).toBeGreaterThan(0);
  });

  it('keeps no margin by the edges of an area away from the edge of the map, building right up to them', () => {
    // given
    const area = {
      width: { min: 40, max: 40 },
      height: { min: 20, max: 20 },
      gravity: { toward: 'center' as const, strength: 1 },
    };

    const box = { x: 20, y: 10, width: 40, height: 20 };

    // when
    const { buildings } = town({ area, margin: 1 });

    // then
    const gaps = buildings.map(({ footprint }) =>
      Math.min(
        footprint.x - box.x,
        footprint.y - box.y,
        box.x + box.width - footprint.x - footprint.width,
        box.y + box.height - footprint.y - footprint.height,
      ),
    );
    expect(Math.min(...gaps)).toBe(0);
  });

  it('opens no door onto the edge of the map', () => {
    for (const seed of SEEDS) {
      for (const options of [{ backDoors: 1, joined: 0 }, { joined: 1 }]) {
        // when
        const { grid } = town(options, seed);

        // then
        for (const [x, y] of tilesOf({ x: 0, y: 0, width: 80, height: 40 })) {
          if (grid.get(x, y) === Tile.Door) {
            const gap = Math.min(x, y, 79 - x, 39 - y);
            expect(
              gap,
              `seed ${String(seed)} at ${String(x)},${String(y)}`,
            ).not.toBe(1);
          }
        }
      }
    }
  });

  it('throws a RangeError for a fractional margin', () => {
    // given
    const options = { margin: 1.5 };

    // when
    const make = () => placeBuildings(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('builds nothing without roads', () => {
    // given
    const options = {};

    // when
    const { rooms } = pipeline(grassMap(), [placeBuildings(options)], {
      random: mulberry32(1),
    });

    // then
    expect(rooms).toEqual([]);
  });

  it('appends its rooms to those of the steps before it', () => {
    // given
    const left = {
      area: {
        width: { min: 40, max: 40 },
        x: { min: 0, max: 0, anchor: 'left' as const },
      },
    };
    const right = {
      area: {
        width: { min: 40, max: 40 },
        x: { min: 79, max: 79, anchor: 'right' as const },
      },
    };

    // when
    const { rooms, roomGroups } = pipeline(
      grassMap(),
      [layStreets(), placeBuildings(left), placeBuildings(right)],
      { random: mulberry32(1) },
    );

    // then
    expect(rooms.map(({ id }) => id)).toEqual(rooms.map((_, i) => i));
    expect(
      rooms.every(({ group }) => roomGroups[group ?? -1] !== undefined),
    ).toBe(true);
    expect(
      rooms.some(({ x }) => x < 40) && rooms.some(({ x }) => x >= 40),
    ).toBe(true);
  });

  it('builds inside its area only', () => {
    // given
    const options = {
      area: {
        width: { min: 30, max: 30 },
        x: { min: 0, max: 0, anchor: 'left' as const },
      },
    };

    // when
    const { buildings } = town(options);

    // then
    expect(buildings.length).toBeGreaterThan(0);
    for (const { footprint } of buildings) {
      expect(footprint.x + footprint.width).toBeLessThanOrEqual(30);
    }
  });

  it('throws a RangeError for a frontage below 3', () => {
    // given
    const options = { frontage: { min: 2, max: 5 } };

    // when
    const make = () => placeBuildings(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for a joined chance above 1', () => {
    // given
    const options = { joined: 2 };

    // when
    const make = () => placeBuildings(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for a negative setback chance', () => {
    // given
    const options = { setbackChance: -0.1 };

    // when
    const make = () => placeBuildings(options);

    // then
    expect(make).toThrow(RangeError);
  });

  describe('by a town wall', () => {
    function walled(walls: 'gap' | 'merge', seed = 1) {
      const result = pipeline(
        grassMap(),
        [
          layTownWall({ thickness: 2, gates: { min: 1, max: 2 } }),
          layStreets({ blockDepth: { min: 4, max: 9 } }),
          placeBuildings({ walls, depth: { min: 4, max: 10 } }),
        ],
        { random: mulberry32(seed) },
      );
      const [wall] = result.townWalls;
      if (!wall) {
        throw new Error('no wall');
      }
      const within = (box: Area, x: number, y: number) =>
        x >= box.x &&
        y >= box.y &&
        x < box.x + box.width &&
        y < box.y + box.height;
      return {
        ...result,
        buildings: buildingsOf(result.roomGroups),
        isWall: (x: number, y: number) =>
          within(wall.area, x, y) && !within(wall.interior, x, y),
        isGate: (x: number, y: number) =>
          wall.gates.some(({ area }) => within(area, x, y)),
        within,
      };
    }

    it('keeps a tile clear of the town wall with walls gap', () => {
      for (const seed of SEEDS) {
        // given
        const walls = 'gap';

        // when
        const { buildings, isWall } = walled(walls, seed);

        // then
        for (const { footprint } of buildings) {
          for (const [x, y] of tilesOf(grown(footprint))) {
            expect(
              isWall(x, y),
              `seed ${String(seed)} at ${String(x)},${String(y)}`,
            ).toBe(false);
          }
        }
      }
    });

    it('builds some buildings into the town wall with walls merge', () => {
      // given
      const walls = 'merge';

      // when
      const runs = SEEDS.map((seed) => walled(walls, seed));

      // then
      const merged = runs.flatMap(({ buildings, isWall }) =>
        buildings.filter(({ footprint }) =>
          tilesOf(footprint).some(([x, y]) => isWall(x, y)),
        ),
      );
      expect(merged.length).toBeGreaterThan(0);
    });

    it('lets a town wall touch a building only where the building merged into it', () => {
      for (const seed of SEEDS) {
        // given
        const walls = 'merge';

        // when
        const { buildings, isWall, within } = walled(walls, seed);

        // then
        for (const { footprint } of buildings) {
          for (const [x, y] of tilesOf(grown(footprint))) {
            if (within(footprint, x, y) || !isWall(x, y)) {
              continue;
            }
            const continues = [
              [x - 1, y],
              [x + 1, y],
              [x, y - 1],
              [x, y + 1],
              [x - 1, y - 1],
              [x + 1, y - 1],
              [x - 1, y + 1],
              [x + 1, y + 1],
            ].some(
              ([nx = -1, ny = -1]) =>
                within(footprint, nx, ny) && isWall(nx, ny),
            );
            expect(continues).toBe(true);
          }
        }
      }
    });

    it('never puts a door in the town wall', () => {
      for (const seed of SEEDS) {
        // given
        const walls = 'merge';

        // when
        const { grid, isWall } = walled(walls, seed);

        // then
        for (const [x, y] of tilesOf({ x: 0, y: 0, width: 80, height: 40 })) {
          if (isWall(x, y)) {
            expect(grid.get(x, y)).not.toBe(Tile.Door);
          }
        }
      }
    });

    it('keeps a tile clear of the gates either way', () => {
      for (const walls of ['gap', 'merge'] as const) {
        for (const seed of SEEDS) {
          // given
          const chosen = walls;

          // when
          const { buildings, isGate } = walled(chosen, seed);

          // then
          for (const { footprint } of buildings) {
            for (const [x, y] of tilesOf(grown(footprint))) {
              expect(isGate(x, y)).toBe(false);
            }
          }
        }
      }
    });

    it.each([
      ['shut', 'gap'],
      ['shut', 'merge'],
      ['open', 'gap'],
      ['open', 'merge'],
    ] as const)(
      'builds the same town in a fence as in a stone wall, with %s gates and walls %s',
      (gates, walls) => {
        // given
        const fence = 130;
        const opened = gates === 'open' ? 4 : 0;
        const build = (tile: TileValue, seed: number) =>
          pipeline(
            grassMap(),
            [
              layTownWall({ tile }),
              // streets outside, so that a leaky fence would join yards to them
              layStreets({ blockDepth: { min: 4, max: 9 } }),
              openExits({ at: 'gates', count: { min: opened, max: opened } }),
              placeBuildings({
                walls,
                depth: { min: 4, max: 10 },
                joined: 1,
                backDoors: 0,
              }),
            ],
            { random: mulberry32(seed) },
          );

        // 28 and 29 have yards closed in by the wall itself
        for (const seed of [...SEEDS, 28, 29]) {
          // when
          const fenced = build(fence, seed);

          // then
          const stone = build(Tile.Wall, seed);
          const { grid } = fenced;
          for (let y = 0; y < grid.height; ++y) {
            for (let x = 0; x < grid.width; ++x) {
              if ((grid.get(x, y) as TileValue) === fence) {
                grid.set(x, y, Tile.Wall);
              }
            }
          }
          expect(grid.toString()).toBe(stone.grid.toString());
          expect(fenced.roomGroups).toEqual(stone.roomGroups);
        }
      },
    );

    it('leaves other walls to the rules of joined buildings', () => {
      // given
      const steps = (walls: 'gap' | 'merge') => [
        layStreets(),
        placeBuildings({ walls }),
      ];

      // when
      const gap = pipeline(grassMap(), steps('gap'), { random: mulberry32(1) });
      const merge = pipeline(grassMap(), steps('merge'), {
        random: mulberry32(1),
      });

      // then
      expect(merge.grid.toString()).toBe(gap.grid.toString());
    });

    it('throws a RangeError for an unknown walls option', () => {
      // given
      const options = { walls: 'join' } as unknown as PlaceBuildingsOptions;

      // when
      const make = () => placeBuildings(options);

      // then
      expect(make).toThrow(RangeError);
    });
  });

  it('throws a RangeError for area.plots, which hold no road', () => {
    // given
    const options = { area: { plots: ['block'] } };

    // when
    const call = () => placeBuildings(options);

    // then
    expect(call).toThrow(RangeError);
  });

  it('marks no lots at fill 1', () => {
    // given
    const options = { fill: 1 };

    // when
    const { plots } = town(options);

    // then
    expect(plots.filter(({ kind }) => kind === 'lot')).toEqual([]);
  });

  it('marks the empty lots as plots of free ground that never overlap', () => {
    for (const seed of SEEDS) {
      // given
      const options = { fill: 0.5, joined: 1 };

      // when
      const { grid, reserved, plots } = town(options, seed);

      // then
      const lots = plots.flatMap(({ kind, area }) =>
        kind === 'lot' ? [area] : [],
      );
      expect(lots.length).toBeGreaterThan(0);
      for (const [x, y] of lots.flatMap(tilesOf)) {
        expect(grid.get(x, y)).toBe(Tile.Grass);
        expect(reserved[y * grid.width + x]).toBe(Reserve.None);
      }
      expect(
        lots.some((a, i) => lots.slice(i + 1).some((b) => overlap(a, b))),
      ).toBe(false);
    }
  });

  it('marks its lots in the coordinates of the map, after the plots there are', () => {
    // given
    const options = {
      fill: 0,
      area: {
        width: { min: 40, max: 40 },
        height: { min: 30, max: 30 },
        x: { min: 40, max: 40, anchor: 'left' as const },
      },
    };

    // when
    const { blocks, plots } = town(options);

    // then
    const lots = plots.slice(blocks.length);
    expect(plots.slice(0, blocks.length).map(({ kind }) => kind)).toEqual(
      blocks.map(() => 'block'),
    );
    expect(lots.length).toBeGreaterThan(0);
    expect(lots.every(({ kind, area }) => kind === 'lot' && area.x >= 40)).toBe(
      true,
    );
  });
});
