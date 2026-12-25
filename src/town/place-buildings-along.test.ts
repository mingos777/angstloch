import { describe, expect, it } from 'vitest';
import type { Area } from '../core/area';
import { Tile } from '../core/tile';
import { emptyMap } from '../pipeline/empty-map';
import { pipeline } from '../pipeline/pipeline';
import { layHedges } from '../planting/lay-hedges';
import { mulberry32 } from '../test-helpers/mulberry32';
import { layStreets } from './lay-streets';
import { placeBuildings } from './place-buildings';
import { placeSquares } from './place-squares';

const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);

const FIELD = { min: 16, max: 28 };

function farm(seed: number, along: 'roads' | 'squares', around: number) {
  const { rooms, roomGroups } = pipeline(
    emptyMap({ width: 80, height: 40, tile: Tile.Grass }),
    [
      layStreets({ blockDepth: FIELD, blockLength: 34 }),
      layHedges({ around, split: 0 }),
      placeSquares({
        width: { min: 8, max: 8 },
        height: { min: 6, max: 6 },
        area: { plots: [around === 0 ? 'block' : 'garden'] },
        count: { min: 1, max: 1 },
      }),
      placeBuildings({ along, setbackChance: 0 }),
    ],
    { random: mulberry32(seed) },
  );
  return {
    square: rooms.find(({ kind }) => kind === 'square') as Area,
    buildings: roomGroups.flatMap((group) =>
      group.kind === 'building' ? [group] : [],
    ),
  };
}

describe('placeBuildings, along', () => {
  it.each([0, 1])(
    "puts every front door on the square with 'squares' (hedges round %d of the blocks)",
    (around) => {
      for (const seed of SEEDS) {
        // given
        const along = 'squares';

        // when
        const { square, buildings } = farm(seed, along, around);

        // then
        expect(buildings.length).toBeGreaterThan(0);
        for (const { doors } of buildings) {
          const [door] = doors;
          const dx = Math.max(
            square.x - (door?.x ?? 0),
            (door?.x ?? 0) - (square.x + square.width - 1),
            0,
          );
          const dy = Math.max(
            square.y - (door?.y ?? 0),
            (door?.y ?? 0) - (square.y + square.height - 1),
            0,
          );
          // straight on it, or a tile back
          expect(Math.min(dx, dy)).toBe(0);
          expect(dx + dy).toBeGreaterThan(0);
          expect(dx + dy).toBeLessThanOrEqual(2);
        }
      }
    },
  );

  it('builds along the lanes too by default', () => {
    // given
    const along = 'roads';

    // when
    const count = farm(1, along, 0).buildings.length;

    // then
    expect(count).toBeGreaterThan(farm(1, 'squares', 0).buildings.length);
  });

  it('throws a RangeError for an unknown value', () => {
    // given
    const along = 'lanes' as 'roads';

    // when
    const run = () => placeBuildings({ along });

    // then
    expect(run).toThrow(RangeError);
  });
});
