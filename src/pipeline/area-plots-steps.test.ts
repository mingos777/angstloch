import { describe, expect, it } from 'vitest';
import type { Area } from '../core/area';
import { Tile } from '../core/tile';
import { digCatacombs } from '../catacombs/dig-catacombs';
import { digCellularCave } from '../cave/dig-cellular-cave';
import { digNoiseCave } from '../cave/dig-noise-cave';
import { placeClusteredRooms } from '../dungeon/place-clustered-rooms';
import { placePartitionedRooms } from '../dungeon/place-partitioned-rooms';
import { placeScatteredRooms } from '../dungeon/place-scattered-rooms';
import { plantTrees } from '../forest/plant-trees';
import { placeGraves } from '../graveyard/place-graves';
import { placeTombs } from '../graveyard/place-tombs';
import { digMaze } from '../maze/dig-maze';
import { placeMazeRooms } from '../maze/place-maze-rooms';
import { digFishbone } from '../mine/dig-fishbone';
import { digPillarHalls } from '../mine/dig-pillar-halls';
import { digRings } from '../mine/dig-rings';
import { placeCellBlocks } from '../rooms/place-cell-blocks';
import { plantOrchard } from '../planting/plant-orchard';
import { plantVineyard } from '../planting/plant-vineyard';
import { digSewers } from '../sewers/dig-sewers';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layStreets } from '../town/lay-streets';
import { layTownWall } from '../town/lay-town-wall';
import { placeSquares } from '../town/place-squares';
import { emptyMap } from './empty-map';
import type { MapStep } from './map-step';
import { pipeline } from './pipeline';
import type { Plot } from './plot';
import { step } from './step';

const NONE = { min: 0, max: 0 };
const area = { plots: ['field'] };

const FIELDS: Area[] = [
  { x: 2, y: 2, width: 35, height: 31 },
  { x: 41, y: 2, width: 36, height: 30 },
];

/** Marks two fields, with a road round the first for the steps that build along one. */
const markFields = step<object, { plots: Plot[] }>(
  'markFields',
  { adds: ['plots'] },
  ({ grid }) => {
    for (let x = 1; x < 38; ++x) {
      grid.set(x, 1, Tile.Road);
    }
    return { plots: FIELDS.map((field) => ({ kind: 'field', area: field })) };
  },
);

const holds = (field: Area, x: number, y: number) =>
  x >= field.x &&
  y >= field.y &&
  x < field.x + field.width &&
  y < field.y + field.height;

/** Every step with an `area` that takes plots, and the base tile it runs on. */
const STEPS: [MapStep, Tile][] = [
  [digCellularCave({ area }), Tile.Wall],
  [digNoiseCave({ area }), Tile.Wall],
  [digFishbone({ area }), Tile.Wall],
  [digPillarHalls({ area }), Tile.Wall],
  [digRings({ area }), Tile.Wall],
  [digMaze({ area }), Tile.Wall],
  [digSewers({ area, outfalls: NONE }), Tile.Wall],
  [digCatacombs({ area }), Tile.Wall],
  [placeMazeRooms({ area }), Tile.Wall],
  [placeScatteredRooms({ area }), Tile.Wall],
  [placePartitionedRooms({ area }), Tile.Wall],
  [placeClusteredRooms({ area }), Tile.Wall],
  [placeCellBlocks({ area }), Tile.Wall],
  [plantTrees({ area }), Tile.Grass],
  [plantOrchard({ area }), Tile.Grass],
  [plantVineyard({ area }), Tile.Grass],
  [placeSquares({ area }), Tile.Grass],
  [layTownWall({ area }), Tile.Grass],
  [layStreets({ area }), Tile.Grass],
  [placeGraves({ area }), Tile.Grass],
  [placeTombs({ area }), Tile.Grass],
];

describe('the steps with an area', () => {
  it.each(STEPS.map(([made, tile]) => [made.stepName, made, tile] as const))(
    '%s builds in the plots only, and claims them by its name',
    (name, made, tile) => {
      // given
      const base = emptyMap({ width: 80, height: 36, tile });

      // when
      const { grid, reserved, plots } = pipeline(base, [markFields, made], {
        random: mulberry32(1),
      });

      // then
      expect(plots.slice(0, 2).map(({ usedBy }) => usedBy)).toEqual([
        name,
        name,
      ]);
      const changed = Array.from({ length: 80 * 36 }, (_, at) => ({
        x: at % 80,
        y: Math.floor(at / 80),
      })).filter(
        ({ x, y }) =>
          y !== 1 && (grid.get(x, y) !== tile || reserved[y * 80 + x] !== 0),
      );
      expect(changed.length).toBeGreaterThan(0);
      expect(
        changed.filter(
          ({ x, y }) => !FIELDS.some((field) => holds(field, x, y)),
        ),
      ).toEqual([]);
    },
  );

  it('takes a share of the plots by their chance, and leaves the rest to the next step', () => {
    // given
    const steps = [
      markFields,
      plantOrchard({ area: { plots: ['field'], chance: 0 } }),
      plantVineyard({ area: { plots: ['field'], chance: 1 } }),
    ];

    // when
    const { plots } = pipeline(
      emptyMap({ width: 80, height: 36, tile: Tile.Grass }),
      steps,
      { random: mulberry32(1) },
    );

    // then
    expect(plots?.map(({ usedBy }) => usedBy)).toEqual([
      'plantVineyard',
      'plantVineyard',
    ]);
  });
});
