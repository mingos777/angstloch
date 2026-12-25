import { describe, expect, it } from 'vitest';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { Reserve } from '../pipeline/reserve';
import type { TemplateTerrain } from '../rooms/templates/template-terrain';
import { layShore } from '../shore/lay-shore';
import { layRoads } from '../streams/lay-roads';
import { layStreams } from '../streams/lay-streams';
import { mulberry32 } from '../test-helpers/mulberry32';
import { findTerrain } from './find-terrain';
import { placeClearings } from './place-clearings';
import { plantTrees } from './plant-trees';

/** A forest by the sea, with a stream, a road and a clearing, and the tiles that a terrain holds there. */
function survey(terrain: TemplateTerrain) {
  const base = emptyMap({ width: 80, height: 50, tile: Tile.Grass });
  const result = pipeline(
    base,
    [
      plantTrees({ density: { min: 0.3, max: 0.3 } }),
      layShore({ angle: 0 }),
      layStreams({ angle: 0, width: { min: 3, max: 3 } }),
      layRoads({ angle: 90 }),
      placeClearings({
        clearings: [{ x: 12, y: 40, radiusX: { min: 6, max: 6 } }],
      }),
    ],
    { random: mulberry32(1) },
  );
  const state = { ...result, base: Tile.Grass };
  const marks = findTerrain(state, terrain);
  const tiles = Array.from(marks).flatMap((mark, at) =>
    mark === 1 ? [{ x: at % 80, y: Math.floor(at / 80) }] : [],
  );
  return {
    state,
    marks,
    tiles,
    kinds: new Set(tiles.map(({ x, y }) => result.grid.get(x, y))),
  };
}

describe('findTerrain', () => {
  it.each<[TemplateTerrain, Tile[]]>([
    ['beach', [Tile.Sand]],
    ['road', [Tile.Road]],
    ['clearing', [Tile.Grass]],
    ['grassland', [Tile.Grass, Tile.Tree]],
  ])('finds only the tiles of the %s', (terrain, expected) => {
    // given
    const asked = terrain;

    // when
    const { kinds } = survey(asked);

    // then
    expect(kinds).toEqual(new Set(expected));
  });

  it.each<[TemplateTerrain, Tile]>([
    ['beach', Tile.Sand],
    ['road', Tile.Road],
  ])('finds all of the %s', (terrain, tile) => {
    // given
    const asked = terrain;

    // when
    const { state, tiles } = survey(asked);

    // then
    const there = Array.from({ length: 80 * 50 }, (_, at) =>
      state.grid.get(at % 80, Math.floor(at / 80)),
    ).filter((found) => found === tile);
    expect(tiles).toHaveLength(there.length);
  });

  it('keeps the grassland and the clearings apart', () => {
    // given
    const clearing = survey('clearing');

    // when
    const grassland = survey('grassland');

    // then
    expect(clearing.tiles).toContainEqual({ x: 12, y: 40 });
    expect(grassland.marks.some((mark, at) => mark && clearing.marks[at])).toBe(
      false,
    );
  });

  it('leaves out the reserved tiles', () => {
    // given
    const { state, tiles } = survey('beach');
    const [first] = tiles;
    const at = (first?.y ?? 0) * 80 + (first?.x ?? 0);
    state.reserved[at] = Reserve.Solid;

    // when
    const marks = findTerrain(state, 'beach');

    // then
    expect(marks[at]).toBe(0);
  });

  it.each<TemplateTerrain>(['beach', 'road', 'clearing'])(
    'finds no %s on a map without one',
    (terrain) => {
      // given
      const state = emptyMap({ width: 10, height: 10, tile: Tile.Grass })();

      // when
      const marks = findTerrain(state, terrain);

      // then
      expect(marks.includes(1)).toBe(false);
    },
  );
});
