import { assertFraction } from '../core/assert-fraction';
import { assertTile } from '../core/assert-tile';
import { assertNoiseLevel } from './assert-noise-level';
import type { WetlandBands } from './wetland-bands';

/**
 * Throws a `RangeError` unless every level of the bands is from -1 to 1 and
 * they rise from `deepLevel` through `reedLevel` and `waterLevel` to
 * `mudLevel`, the chances are from 0 to 1, and the tiles are tiles (`TileValue`).
 */
export function assertWetlandBands(bands: WetlandBands): void {
  const { deepLevel, reedLevel, waterLevel, mudLevel } = bands;
  const levels = Object.entries({ deepLevel, reedLevel, waterLevel, mudLevel });
  for (const [name, value] of levels) {
    assertNoiseLevel(name, value);
  }
  for (let i = 1; i < levels.length; ++i) {
    const [lowName, low] = levels[i - 1] as [string, number];
    const [highName, high] = levels[i] as [string, number];
    if (low > high) {
      throw new RangeError(
        `${lowName} (${String(low)}) must not exceed ${highName} (${String(high)})`,
      );
    }
  }
  assertFraction('reedDensity', bands.reedDensity);
  assertFraction('standingTrees', bands.standingTrees);
  assertFraction('deadTrees', bands.deadTrees);
  const { treeTile, deepTile, shallowTile, reedTile, mudTile, deadTreeTile } =
    bands;
  const tiles = {
    treeTile,
    deepTile,
    shallowTile,
    reedTile,
    mudTile,
    deadTreeTile,
  };
  for (const [name, value] of Object.entries(tiles)) {
    assertTile(name, value);
  }
}
