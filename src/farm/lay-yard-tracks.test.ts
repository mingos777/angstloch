import { describe, expect, it } from 'vitest';
import type { Grid } from '../core/grid';
import { Tile } from '../core/tile';
import type { TileValue } from '../core/tile-value';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import type { AnyStep } from '../pipeline/pipeline-chain';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { layHedges } from '../planting/lay-hedges';
import { plantVineyard } from '../planting/plant-vineyard';
import type { Road } from '../roads/road';
import type { Room } from '../rooms/room';
import { layRoads } from '../streams/lay-roads';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layStreets } from '../town/lay-streets';
import { placeBuildings } from '../town/place-buildings';
import { placeSquares } from '../town/place-squares';
import { layYardTracks } from './lay-yard-tracks';
import type { LayYardTracksOptions } from './lay-yard-tracks-options';

const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);
const [WIDTH, HEIGHT] = [80, 40];
const HEDGE = 130;
const TRACK = 140;

const one = { min: 1, max: 1 };
const yard = { width: { min: 8, max: 10 }, height: { min: 6, max: 7 } };

/** A yard with buildings round it, in the open. */
const HERMIT = [placeSquares(yard), placeBuildings()];

/** A yard with buildings round it, in one of the hedged fields between lanes. */
const FIELDS = [
  layStreets({ blockDepth: { min: 14, max: 28 }, blockLength: 34 }),
  layHedges({ around: 1, split: 0, tile: HEDGE }),
  placeSquares({ ...yard, area: { plots: ['garden'] }, count: one }),
  placeBuildings({ hedged: 0 }),
];

/** A tile that the tracks changed. */
interface Change {
  x: number;
  y: number;
  from: TileValue;
  to: TileValue;
}

/** The map of the steps, and the same map with the tracks laid on it. */
function lay(
  seed: number,
  steps: readonly AnyStep[],
  options: LayYardTracksOptions = {},
) {
  const make = (all: readonly AnyStep[]) =>
    pipeline(
      emptyMap({ width: WIDTH, height: HEIGHT, tile: Tile.Grass }),
      [...all] as never,
      { random: mulberry32(seed) },
    ) as unknown as {
      grid: Grid;
      rooms: Room[];
      roads: Road[];
      exits: { x: number; y: number }[];
      attempts: number;
    };
  const before = make(steps);
  const after = make([...steps, layYardTracks(options)]);
  expect(after.attempts).toBe(1);
  const square = after.rooms.find(({ kind }) => kind === 'square') as Room;
  const changed = Array.from({ length: WIDTH * HEIGHT }, (_, at) => ({
    x: at % WIDTH,
    y: Math.floor(at / WIDTH),
  }))
    .map(({ x, y }): Change => ({
      x,
      y,
      from: before.grid.get(x, y),
      to: after.grid.get(x, y),
    }))
    .filter(({ from, to }) => from !== to);
  return { ...after, square, changed, track: after.roads.at(-1) as Road };
}

const holds = (area: Room, { x, y }: { x: number; y: number }) =>
  x >= area.x &&
  y >= area.y &&
  x < area.x + area.width &&
  y < area.y + area.height;

const isOnBorder = ({ x, y }: { x: number; y: number }) =>
  x === 0 || y === 0 || x === WIDTH - 1 || y === HEIGHT - 1;

describe('layYardTracks', () => {
  it.each([
    ['in the open', HERMIT],
    ['between hedges and lanes', FIELDS],
  ])('leads from the yard to the edge of the map %s', (_, steps) => {
    for (const seed of SEEDS) {
      // when
      const { grid, track, square, exits } = lay(seed, steps);

      // then
      const { points } = track;
      const last = points.at(-1) ?? { x: -1, y: -1 };
      expect(holds(square, points[0] ?? { x: -1, y: -1 })).toBe(true);
      expect(points.slice(1).some((point) => holds(square, point))).toBe(false);
      expect(isOnBorder(last)).toBe(true);
      expect(exits).toContainEqual(last);
      points.slice(1).forEach(({ x, y }, i) => {
        const from = points[i] ?? { x: -9, y: -9 };
        expect(Math.abs(x - from.x) + Math.abs(y - from.y)).toBe(1);
        expect(grid.get(x, y)).toBe(Tile.Road);
      });
    }
  });

  it.each([
    ['in the open', HERMIT],
    ['between hedges and lanes', FIELDS],
  ])('lays road over ground and hedges only %s', (_, steps) => {
    for (const seed of SEEDS) {
      // when
      const { changed } = lay(seed, steps);

      // then
      expect(changed.length).toBeGreaterThan(0);
      for (const { from, to } of changed) {
        expect(to).toBe(Tile.Road);
        expect([Tile.Grass, HEDGE]).toContain(from);
      }
    }
  });

  it('leaves the tiles of the lanes it crosses, and those of the yard', () => {
    // when
    const crossings = SEEDS.map((seed) => {
      const { grid, track, changed } = lay(seed, FIELDS, {
        roadTile: TRACK,
        angle: seed * 90,
      });
      expect(changed.every(({ to }) => to === TRACK)).toBe(true);
      expect(changed.every(({ from }) => from !== Tile.Road)).toBe(true);
      return track.points
        .slice(1)
        .filter(({ x, y }) => grid.get(x, y) === Tile.Road).length;
    });

    // then
    expect(Math.max(...crossings)).toBeGreaterThan(0);
  });

  it('clears the vines of its verge', () => {
    // given
    const steps = [...HERMIT, plantVineyard({ angle: 20, fill: 1 })];

    // when
    const { grid, track } = lay(1, steps, { clearance: 1 });

    // then
    const beside = track.points
      .slice(1)
      .flatMap(({ x, y }) =>
        [-1, 0, 1].flatMap((dy) =>
          [-1, 0, 1].map((dx) => ({ x: x + dx, y: y + dy })),
        ),
      )
      .filter(({ x, y }) => grid.inBounds(x, y));
    expect(beside.some(({ x, y }) => grid.get(x, y) === Tile.Vine)).toBe(false);
  });

  it.each([0, 90, 180, 270])('heads for an angle of %i degrees', (angle) => {
    for (const seed of SEEDS) {
      // when
      const { track } = lay(seed, [placeSquares(yard)], {
        angle,
        windiness: 0,
      });

      // then
      const [from, to] = [track.points[0], track.points.at(-1)];
      const heading =
        (Math.atan2(
          (to?.y ?? 0) - (from?.y ?? 0),
          (to?.x ?? 0) - (from?.x ?? 0),
        ) *
          180) /
        Math.PI;
      const off = Math.abs(((heading - angle + 900) % 360) - 180);
      expect(off).toBeLessThan(45);
    }
  });

  it('keeps near its angle past buildings, hedges and lanes', () => {
    // when
    const turns = [0, 90, 180, 270].flatMap((angle) =>
      SEEDS.map((seed) => {
        const { track } = lay(seed, FIELDS, { angle, windiness: 0 });
        const [from, to] = [track.points.at(-8), track.points.at(-1)];
        const heading =
          (Math.atan2(
            (to?.y ?? 0) - (from?.y ?? 0),
            (to?.x ?? 0) - (from?.x ?? 0),
          ) *
            180) /
          Math.PI;
        return Math.abs(((heading - angle + 900) % 360) - 180);
      }),
    );

    // then
    const near = turns.filter((turn) => turn < 45).length;
    expect(near / turns.length).toBeGreaterThan(0.8);
  });

  it('is as wide as asked for', () => {
    // when
    const [narrow, wide] = [1, 3].map(
      (width) =>
        lay(1, [placeSquares(yard)], { width: { min: width, max: width } })
          .changed.length,
    );

    // then
    expect(wide).toBeGreaterThan(2 * (narrow ?? Infinity));
  });

  it('lists its track after the roads that were there', () => {
    // given
    const steps = [layRoads({ angle: 90 }), ...HERMIT];

    // when
    const { roads } = pipeline(
      emptyMap({ width: WIDTH, height: HEIGHT, tile: Tile.Grass }),
      [layRoads({ angle: 90 }), placeSquares(yard), layYardTracks()],
      { random: mulberry32(1) },
    );
    const { roads: before } = pipeline(
      emptyMap({ width: WIDTH, height: HEIGHT, tile: Tile.Grass }),
      steps.slice(0, 1) as [ReturnType<typeof layRoads>],
      { random: mulberry32(1) },
    );

    // then
    expect(roads).toHaveLength(before.length + 1);
    expect(roads.slice(0, -1)).toEqual(before);
    expect(roads.at(-1)?.kind).toBe('branch');
  });

  it('lays nothing without a square', () => {
    // given
    const noRooms = step<object, { rooms: Room[] }>(
      'noRooms',
      { adds: ['rooms'] },
      () => ({ rooms: [] }),
    );

    // when
    const { grid, roads } = pipeline(
      emptyMap({ width: 20, height: 20, tile: Tile.Grass }),
      [noRooms, layYardTracks()],
      { random: mulberry32(1) },
    );

    // then
    expect(roads).toEqual([]);
    expect(grid.toString()).not.toContain('=');
  });

  it('throws when the yard has no way out', () => {
    // given
    const wallIn = step<{ rooms: Room[] }>('wallIn', {}, (state) => {
      const [square] = state.rooms;
      if (square) {
        for (let y = square.y - 1; y <= square.y + square.height; ++y) {
          for (let x = square.x - 1; x <= square.x + square.width; ++x) {
            if (!holds(square, { x, y })) {
              stampTile(state, x, y, Tile.Wall);
            }
          }
        }
      }
      return {};
    });

    // when
    const run = () =>
      pipeline(
        emptyMap({ width: 40, height: 40, tile: Tile.Grass }),
        [placeSquares(yard), wallIn, layYardTracks()],
        { random: mulberry32(1) },
      );

    // then
    expect(run).toThrow('no way');
  });

  it.each([
    ['width', { width: { min: 0, max: 1 } }],
    ['windiness', { windiness: 1.1 }],
    ['angle', { angle: NaN }],
    ['roadTile', { roadTile: 256 }],
    ['clearance', { clearance: -1 }],
  ])('throws a RangeError for a bad %s', (name, options) => {
    // when
    const make = () => layYardTracks(options);

    // then
    expect(make).toThrow(RangeError);
    expect(make).toThrow(name);
  });
});
