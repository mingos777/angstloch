import { describe, expect, it } from 'vitest';
import type { Grid } from '../core/grid';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import type { RoomTemplate } from '../rooms/templates/room-template';
import { TemplateCell } from '../rooms/templates/template-cell';
import { TemplatePlacementError } from '../rooms/templates/template-placement-error';
import { mulberry32 } from '../test-helpers/mulberry32';
import { createSwampSteps } from './create-swamp-steps';
import { generateSwamp } from './generate-swamp';
import type { SwampOptions } from './swamp-options';

const { Floor: F, Wall: W } = TemplateCell;

const HUT: RoomTemplate = {
  name: 'hut',
  cells: [
    [W, W, W],
    [W, F, W],
    [W, F, W],
  ],
};

/** No water and no mud: every level at the bottom. */
const DRY = {
  deepLevel: -1,
  reedLevel: -1,
  waterLevel: -1,
  mudLevel: -1,
  mudPatches: { level: -1 },
};

function swamp(options: Partial<SwampOptions> = {}, seed = 1) {
  return generateSwamp({
    width: 80,
    height: 50,
    random: mulberry32(seed),
    ...options,
  });
}

function count(grid: Grid, tile: Tile): number {
  let total = 0;
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      total += grid.get(x, y) === tile ? 1 : 0;
    }
  }
  return total;
}

describe('generateSwamp', () => {
  it('floods part of the map with the defaults', () => {
    // given
    const options = {};

    // when
    const { grid } = swamp(options);

    // then
    for (const tile of [
      Tile.Grass,
      Tile.Tree,
      Tile.ShallowWater,
      Tile.DeepWater,
      Tile.Mud,
    ]) {
      expect(count(grid, tile)).toBeGreaterThan(0);
    }
  });

  it('makes the map of its steps', () => {
    // given
    const options = { swamp: { reedDensity: 0.5 } };

    // when
    const result = swamp(options, 4);

    // then
    const steps = pipeline(
      emptyMap({ width: 80, height: 50, tile: Tile.Grass }),
      createSwampSteps(options),
      { random: mulberry32(4) },
    );
    expect(result.grid.toString()).toBe(steps.grid.toString());
  });

  it('passes the trees to plantTrees', () => {
    // given
    const options = { trees: { density: { min: 0, max: 0 } } };

    // when
    const { grid } = swamp(options);

    // then
    expect(count(grid, Tile.Tree) + count(grid, Tile.DeadTree)).toBe(0);
  });

  it('passes the swamp to floodSwamp', () => {
    // given
    const options = { swamp: DRY };

    // when
    const { grid } = swamp(options);

    // then
    expect(count(grid, Tile.Grass) + count(grid, Tile.Tree)).toBe(80 * 50);
  });

  it('places no templates by default', () => {
    // given
    const options = {};

    // when
    const { templates } = swamp(options);

    // then
    expect(templates).toEqual([]);
  });

  it('places the templates and reports them', () => {
    // given
    const options = {
      templates: {
        templates: [
          {
            ...HUT,
            count: { min: 2, max: 2 },
            buildOn: [Tile.Mud, Tile.ShallowWater, Tile.Reeds],
          },
        ],
      },
    };

    // when
    const { templates } = swamp(options);

    // then
    expect(templates).toHaveLength(2);
  });

  it('throws a TemplatePlacementError for a template that finds no spot on the water', () => {
    // given
    const wide: RoomTemplate = {
      cells: [Array.from({ length: 80 }, () => F)],
    };
    const options = {
      swamp: { waterLevel: 1, mudLevel: 1, reedLevel: -0.25 },
      templates: { templates: [wide] },
    };

    // when
    const make = () => swamp(options);

    // then
    expect(make).toThrow(TemplatePlacementError);
  });

  it('lays no streams and no footbridges by default', () => {
    // given
    const options = {};

    // when
    const { streams, bridges } = swamp(options);

    // then
    expect(streams).toEqual([]);
    expect(bridges).toEqual([]);
  });

  it('lays the streams and reports them', () => {
    // given
    const options = { streams: { angle: 0 } };

    // when
    const { streams } = swamp(options);

    // then
    expect(streams).toHaveLength(1);
  });

  it('lays the streams before the flood', () => {
    // given
    const options = { streams: { angle: 0 }, footbridges: false as const };

    const names: string[] = [];

    // when
    const { grid } = swamp(options, 5);

    // then
    const steps = pipeline(
      emptyMap({ width: 80, height: 50, tile: Tile.Grass }),
      createSwampSteps(options),
      { random: mulberry32(5), onStep: (name) => names.push(name) },
    );
    expect(names).toEqual(['plantTrees', 'layStreams', 'floodSwamp']);
    expect(grid.toString()).toBe(steps.grid.toString());
  });

  it('lays footbridges across the streams by default', () => {
    // given
    const options = { streams: { width: { min: 3, max: 3 } } };

    // when
    const { bridges } = swamp(options);

    // then
    expect(bridges.length).toBeGreaterThan(0);
  });

  it('lays no footbridges with footbridges false', () => {
    // given
    const options = {
      streams: { width: { min: 3, max: 3 } },
      footbridges: false as const,
    };

    // when
    const { grid } = swamp(options);

    // then
    expect(count(grid, Tile.Bridge)).toBe(0);
  });

  it('reports one attempt and no failures for a map that works', () => {
    // given
    const options = {};

    // when
    const { attempts, failures } = swamp(options);

    // then
    expect(attempts).toBe(1);
    expect(failures).toEqual([]);
  });

  it('makes the same swamp for the same seed', () => {
    // given
    const options = {};

    // when
    const first = swamp(options, 9);
    const second = swamp(options, 9);

    // then
    expect(first.grid.toString()).toBe(second.grid.toString());
  });

  it('throws a RangeError for a bad option of a step', () => {
    // given
    const options = { swamp: { deepLevel: 2 } };

    // when
    const make = () => swamp(options);

    // then
    expect(make).toThrow(RangeError);
  });

  it('throws a RangeError for a width that is not a positive whole number', () => {
    // given
    const options = { width: 0 };

    // when
    const make = () => swamp(options);

    // then
    expect(make).toThrow(RangeError);
  });
});
