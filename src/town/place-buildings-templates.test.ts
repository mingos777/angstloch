import { describe, expect, it } from 'vitest';
import type { Area } from '../core/area';
import { DIRECTIONS } from '../core/directions';
import { Tile } from '../core/tile';
import { placeScatteredRooms } from '../dungeon/place-scattered-rooms';
import { placeTemplates } from '../forest/place-templates';
import { emptyMap } from '../pipeline/empty-map';
import { labelPieces } from '../pipeline/label-pieces';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import type { BuildingGroup } from '../rooms/building-group';
import type { RoomTemplate } from '../rooms/templates/room-template';
import { TemplateCell } from '../rooms/templates/template-cell';
import { TemplatePlacementError } from '../rooms/templates/template-placement-error';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layStreets } from './lay-streets';
import { placeBuildings } from './place-buildings';
import { placeSquares } from './place-squares';
import type { PlaceBuildingsOptions } from './place-buildings-options';

const {
  Unused: _,
  Floor: F,
  Wall: W,
  Exit: E,
  Door: D,
  OptionalExit: O,
} = TemplateCell;

const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);

/** A church: a door in its front wall, an optional side door, an apse. */
const CHURCH: RoomTemplate = {
  name: 'church',
  rotate: [0, 90, 180, 270],
  cells: [
    [_, W, W, W, W, W, _],
    [W, W, F, F, F, W, W],
    [W, F, F, F, F, F, W],
    [O, F, F, F, F, F, W],
    [W, F, F, F, F, F, W],
    [W, W, W, D, W, W, W],
  ],
};

/** A hall whose entrance is an exit, a door or a plain opening by `doorChance`. */
const HALL: RoomTemplate = {
  name: 'hall',
  rotate: [0, 90, 180, 270],
  cells: [
    [W, W, W, W, W],
    [W, F, F, F, W],
    [W, F, F, F, W],
    [W, W, E, W, W],
  ],
};

const grassMap = () => emptyMap({ width: 80, height: 40, tile: Tile.Grass });

function town(options: PlaceBuildingsOptions, seed = 1) {
  const result = pipeline(grassMap(), [layStreets(), placeBuildings(options)], {
    random: mulberry32(seed),
    attempts: 1,
  });
  const templated = result.rooms.filter(
    ({ template }) => template !== undefined,
  );
  return { ...result, templated };
}

const within = (box: Area, x: number, y: number) =>
  x >= box.x && y >= box.y && x < box.x + box.width && y < box.y + box.height;

describe('placeBuildings with templates', () => {
  it('places every copy as a building of one room that keeps the template fields', () => {
    // given
    const options = {
      templates: [CHURCH, { ...HALL, count: { min: 2, max: 2 } }],
    };

    // when
    const { templated, roomGroups } = town(options);

    // then
    expect(templated.map(({ templateName }) => templateName)).toEqual([
      'church',
      'hall',
      'hall',
    ]);
    for (const room of templated) {
      const group = roomGroups[room.group ?? -1] as BuildingGroup;
      expect(group.kind).toBe('building');
      expect(group.rooms).toEqual([room.id]);
      expect(group.footprint).toEqual({
        x: room.x,
        y: room.y,
        width: room.width,
        height: room.height,
      });
      expect(room.kind).toBe('buildingRoom');
      expect(room.rotation).toBeDefined();
      expect(room.mirrored).toBe(false);
    }
  });

  it('places the templates before the other buildings', () => {
    // given
    const options = { templates: [CHURCH] };

    // when
    const { rooms } = town(options);

    // then
    expect(rooms[0]?.templateName).toBe('church');
  });

  it('places the templates at fill 0, and nothing else', () => {
    // given
    const options = { templates: [CHURCH], fill: 0 };

    // when
    const { rooms } = town(options);

    // then
    expect(rooms.map(({ templateName }) => templateName)).toEqual(['church']);
  });

  it('keeps the templates margin tiles clear of the edge of the map', () => {
    for (const seed of SEEDS) {
      // given
      const options = { templates: [CHURCH, HALL], margin: 2 };

      // when
      const { templated } = town(options, seed);

      // then
      for (const { x, y, width, height } of templated) {
        const gap = Math.min(x, y, 80 - x - width, 40 - y - height);
        expect(gap, `seed ${String(seed)}`).toBeGreaterThan(1);
      }
    }
  });

  it('opens the entrance onto a street, past the setback', () => {
    for (const seed of SEEDS) {
      for (const setback of [0, 1, 2]) {
        // given
        const options = {
          templates: [{ ...CHURCH, setback: { min: setback, max: setback } }],
        };

        // when
        const { grid, reserved, roomGroups, templated } = town(options, seed);

        // then
        const group = roomGroups[templated[0]?.group ?? -1] as BuildingGroup;
        const entrance = group.doors[0] ?? { x: -1, y: -1 };
        const out = DIRECTIONS[
          ['top', 'right', 'bottom', 'left'].indexOf(group.front)
        ] ?? { x: 0, y: 0 };
        for (let k = 1; k <= setback; ++k) {
          expect(grid.get(entrance.x + out.x * k, entrance.y + out.y * k)).toBe(
            Tile.Grass,
          );
        }
        const [sx, sy] = [
          entrance.x + out.x * (setback + 1),
          entrance.y + out.y * (setback + 1),
        ];
        expect(grid.get(sx, sy)).toBe(Tile.Road);
        expect(reserved[sy * 80 + sx]).toBe(Reserve.None);
      }
    }
  });

  it('stamps the template as it was drawn, and reserves it', () => {
    // given
    const options = { templates: [{ ...CHURCH, rotate: [0 as const] }] };

    // when
    const { grid, reserved, templated } = town(options);

    // then
    const room = templated[0];
    const expected: Record<number, Tile> = {
      [W]: Tile.Wall,
      [F]: Tile.Floor,
      [D]: Tile.Door,
    };
    CHURCH.cells.forEach((row, dy) => {
      row.forEach((cell, dx) => {
        const [x, y] = [(room?.x ?? 0) + dx, (room?.y ?? 0) + dy];
        if (cell !== _) {
          expect(reserved[y * 80 + x]).toBe(Reserve.Solid);
        }
        if (cell in expected) {
          expect(grid.get(x, y)).toBe(expected[cell]);
        }
      });
    });
  });

  it('makes an exit a door by doorChance', () => {
    for (const doorChance of [0, 1]) {
      // given
      const options = { templates: [HALL], doorChance };

      // when
      const { grid, roomGroups, templated } = town(options);

      // then
      const group = roomGroups[templated[0]?.group ?? -1] as BuildingGroup;
      const entrance = group.doors[0] ?? { x: -1, y: -1 };
      expect(grid.get(entrance.x, entrance.y)).toBe(
        doorChance === 1 ? Tile.Door : Tile.Floor,
      );
    }
  });

  it('keeps clear of the other buildings, and stands on no road', () => {
    for (const seed of SEEDS) {
      // given
      const options = { templates: [CHURCH, HALL] };

      // when
      const { grid, templated, roomGroups, roomShapes } = town(options, seed);

      // then
      for (const room of templated) {
        const shape = roomShapes[room.id];
        const own = roomGroups[room.group ?? -1];
        const others = roomGroups.flatMap((group) =>
          group.kind === 'building' && group !== own ? [group.footprint] : [],
        );
        shape?.cells.forEach((row, dy) => {
          row.forEach((cell, dx) => {
            if (cell === _) {
              return;
            }
            const [x, y] = [room.x + dx, room.y + dy];
            expect(grid.get(x, y)).not.toBe(Tile.Road);
            for (let ny = y - 1; ny <= y + 1; ++ny) {
              for (let nx = x - 1; nx <= x + 1; ++nx) {
                expect(others.some((box) => within(box, nx, ny))).toBe(false);
              }
            }
          });
        });
      }
    }
  });

  it('leaves every room and yard reached from the streets', () => {
    for (const seed of SEEDS) {
      // given
      const options = { templates: [CHURCH, HALL], joined: 1 };

      // when
      const { grid, rooms } = town(options, seed);

      // then
      const piece = labelPieces(grid);
      const reached = new Set<number>();
      for (let at = 0; at < piece.length; ++at) {
        if (grid.get(at % 80, Math.floor(at / 80)) === Tile.Road) {
          reached.add(piece[at] ?? 0);
        }
      }
      for (const room of rooms) {
        const [x, y] =
          room.template === undefined
            ? [room.x, room.y]
            : [room.x + 2, room.y + 2];
        expect(reached.has(piece[y * 80 + x] ?? 0)).toBe(true);
      }
    }
  });

  it('opens an optional exit only as a door, never as floor', () => {
    for (const seed of SEEDS) {
      // given
      const options = {
        templates: [{ ...CHURCH, rotate: [0 as const] }],
        backDoors: 1,
      };

      // when
      const { grid, templated } = town(options, seed);

      // then
      const room = templated[0];
      const tile = grid.get(room?.x ?? 0, (room?.y ?? 0) + 3);
      expect([Tile.Wall, Tile.Door]).toContain(tile);
    }
  });

  it('throws a TemplatePlacementError for a copy that finds no spot', () => {
    // given
    const options = {
      templates: [{ ...HALL, count: { min: 400, max: 400 } }],
    };

    // when
    const run = () => town(options);

    // then
    expect(run).toThrow(TemplatePlacementError);
  });

  it('throws a permanent TemplatePlacementError for a template bigger than the map', () => {
    // given
    const big: RoomTemplate = {
      cells: [
        Array.from({ length: 90 }, () => W),
        [...Array.from({ length: 89 }, () => W), D],
      ].map((row, y) => (y === 1 ? row : row)),
    };
    const options = { templates: [big] };

    // when
    let thrown: unknown;
    try {
      town(options);
    } catch (error) {
      thrown = error;
    }

    // then
    expect(thrown).toBeInstanceOf(TemplatePlacementError);
    expect((thrown as TemplatePlacementError).permanent).toBe(true);
  });

  it('throws a RangeError for a template with the fields of another step', () => {
    for (const field of [
      { positions: [] },
      { areas: [] },
      { clearing: true },
      { chance: 0.5 },
      { margin: 1 },
      { positionAccuracy: 1 },
      { buildOn: [Tile.Mud] },
      { terrain: 'road' as const },
      { affinity: 1 },
    ]) {
      // given
      const options = { templates: [{ ...HALL, ...field }] };

      // when
      const make = () => placeBuildings(options);

      // then
      expect(make).toThrow(RangeError);
    }
  });

  it('throws a RangeError for a template with no entrance', () => {
    // given
    const shut: RoomTemplate = {
      cells: [
        [W, W, W],
        [W, F, O],
        [W, W, W],
      ],
    };

    // when
    const make = () => placeBuildings({ templates: [shut] });

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for a negative setback', () => {
    // given
    const options = {
      templates: [{ ...HALL, setback: { min: -1, max: 1 } }],
    };

    // when
    const make = () => placeBuildings(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for an unknown placement', () => {
    // given
    const options = {
      templates: [{ ...HALL, placement: 'roof' } as unknown as RoomTemplate],
    };

    // when
    const make = () => placeBuildings(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('is rejected by the forest with placement or setback', () => {
    // given
    const ruin: RoomTemplate = {
      cells: [[W, F, W]],
      setback: { min: 0, max: 0 },
    };

    // when
    const make = () => placeTemplates({ templates: [ruin] });

    // then
    expect(make).toThrow(RangeError);
  });

  it('is accepted by the dungeons with placement and setback, which they ignore', () => {
    // given
    const room: RoomTemplate = {
      ...HALL,
      placement: 'street',
      setback: { min: 1, max: 1 },
    };

    // when
    const make = () => placeScatteredRooms({ templates: [room] });

    // then
    expect(make).not.toThrow();
  });

  describe('by and in a square', () => {
    const TOWN_HALL: RoomTemplate = {
      ...HALL,
      name: 'town hall',
      placement: 'square',
    };
    const PAVILION: RoomTemplate = {
      name: 'pavilion',
      placement: 'inSquare',
      cells: [
        [W, E, W],
        [E, F, E],
        [W, E, W],
      ],
    };

    function squareTown(templates: RoomTemplate[], seed = 1, square = {}) {
      const result = pipeline(
        grassMap(),
        [placeSquares(square), layStreets(), placeBuildings({ templates })],
        { random: mulberry32(seed), attempts: 1 },
      );
      const box = result.rooms.find(({ kind }) => kind === 'square') as Area;
      const templated = result.rooms.filter(
        ({ template }) => template !== undefined,
      );
      return { ...result, box, templated };
    }

    it('opens a template facing the square onto the square', () => {
      for (const seed of SEEDS) {
        // given
        const templates = [TOWN_HALL];

        // when
        const { grid, box, templated, roomGroups } = squareTown(
          templates,
          seed,
        );

        // then
        const group = roomGroups[templated[0]?.group ?? -1] as BuildingGroup;
        const entrance = group.doors[0] ?? { x: -1, y: -1 };
        const out = DIRECTIONS[
          ['top', 'right', 'bottom', 'left'].indexOf(group.front)
        ] ?? { x: 0, y: 0 };
        const [x, y] = [entrance.x + out.x, entrance.y + out.y];
        expect(grid.get(x, y)).toBe(Tile.Road);
        expect(within(box, x, y)).toBe(true);
      }
    });

    it('opens a template on a street onto a street, not the square', () => {
      for (const seed of SEEDS) {
        // given
        const templates = [HALL];

        // when
        const { box, templated, roomGroups } = squareTown(templates, seed);

        // then
        const group = roomGroups[templated[0]?.group ?? -1] as BuildingGroup;
        const entrance = group.doors[0] ?? { x: -1, y: -1 };
        const out = DIRECTIONS[
          ['top', 'right', 'bottom', 'left'].indexOf(group.front)
        ] ?? { x: 0, y: 0 };
        expect(within(box, entrance.x + out.x, entrance.y + out.y)).toBe(false);
      }
    });

    it('stands a template in the square with a tile of the square all round', () => {
      for (const seed of SEEDS) {
        // given
        const templates = [PAVILION];

        // when
        const { grid, box, templated } = squareTown(templates, seed);

        // then
        const room = templated[0] as Area;
        expect(room.x).toBeGreaterThan(box.x);
        expect(room.y).toBeGreaterThan(box.y);
        expect(room.x + room.width).toBeLessThan(box.x + box.width);
        expect(room.y + room.height).toBeLessThan(box.y + box.height);
        // its exits open onto the square
        for (const [x, y] of [
          [room.x + 1, room.y - 1],
          [room.x - 1, room.y + 1],
          [room.x + 3, room.y + 1],
          [room.x + 1, room.y + 3],
        ] as const) {
          expect(grid.get(x, y)).toBe(Tile.Road);
        }
      }
    });

    it('takes a template in the square out of the square shape', () => {
      // given
      const templates = [PAVILION];

      // when
      const { rooms, roomShapes, templated } = squareTown(templates);

      // then
      const square = rooms.find(({ kind }) => kind === 'square');
      const shape = roomShapes[square?.id ?? -1];
      const room = templated[0] as Area;
      shape?.cells.forEach((row, dy) => {
        row.forEach((cell, dx) => {
          const [x, y] = [shape.x + dx, shape.y + dy];
          expect(cell).toBe(
            within(room, x, y) ? TemplateCell.Unused : TemplateCell.Floor,
          );
        });
      });
    });

    it('throws a TemplatePlacementError for a template facing the square with no square', () => {
      // given
      const options = { templates: [TOWN_HALL] };

      // when
      const run = () => town(options);

      // then
      expect(run).toThrow(TemplatePlacementError);
    });

    it('throws a TemplatePlacementError for a template too big for the square', () => {
      // given
      const templates = [PAVILION];
      const square = { width: { min: 4, max: 4 }, height: { min: 4, max: 4 } };

      // when
      const run = () => squareTown(templates, 1, square);

      // then
      expect(run).toThrow(TemplatePlacementError);
    });

    it('throws a RangeError for a setback in the square', () => {
      // given
      const options = {
        templates: [{ ...PAVILION, setback: { min: 1, max: 1 } }],
      };

      // when
      const make = () => placeBuildings(options);

      // then
      expect(make).toThrow(RangeError);
    });
  });
});
