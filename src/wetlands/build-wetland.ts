import type { Random } from '../core/random';
import { isFree } from '../pipeline/is-free';
import type { MapState } from '../pipeline/map-state';
import { Reserve } from '../pipeline/reserve';
import type { WetlandBands } from './wetland-bands';

/** How `buildWetland` reads the wetness and treats what is there. */
interface WetlandSource {
  /** The wetness of a tile, from -1 to 1, the lower the wetter. */
  wetness: (x: number, y: number) => number;
  /** Whether shallow water already there deepens in the deep band. */
  deepen: boolean;
  /** Whether a tile of dry ground, above `mudLevel`, is mud all the same. Defaults to none. */
  dryMud?: (x: number, y: number) => boolean;
}

/**
 * Cuts the wetness of every tile into the bands, row by row: deep water, then
 * shallow water with reeds on its fringe, then mud. Water floods every free
 * tile, and the trees on it drown, but some stay standing in the shallow
 * water, alive or dead; nothing it floods is prunable. Mud covers only the
 * base tile, off the reserved tiles. With `deepen`, shallow water that is
 * there already deepens in the deep band. The code under `floodSwamp`.
 */
export function buildWetland(
  state: MapState,
  bands: WetlandBands,
  random: Random,
  { wetness, deepen, dryMud }: WetlandSource,
): void {
  const { grid, base, prunable, reserved } = state;
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      const at = y * grid.width + x;
      const level = wetness(x, y);
      const tile = grid.get(x, y);
      if (level >= bands.mudLevel) {
        if (
          dryMud?.(x, y) === true &&
          tile === base &&
          reserved[at] === Reserve.None
        ) {
          grid.set(x, y, bands.mudTile);
        }
        continue;
      }
      if (level >= bands.waterLevel) {
        if (tile === base && reserved[at] === Reserve.None) {
          grid.set(x, y, bands.mudTile);
        }
        continue;
      }
      if (!isFree(state, x, y)) {
        if (
          deepen &&
          level < bands.deepLevel &&
          tile === bands.shallowTile &&
          reserved[at] === Reserve.None
        ) {
          grid.set(x, y, bands.deepTile);
        }
        continue;
      }
      prunable[at] = 0;
      if (level < bands.deepLevel) {
        grid.set(x, y, bands.deepTile);
      } else if (tile === bands.treeTile && random() < bands.standingTrees) {
        if (random() < bands.deadTrees) {
          grid.set(x, y, bands.deadTreeTile);
        }
      } else if (level >= bands.reedLevel && random() < bands.reedDensity) {
        grid.set(x, y, bands.reedTile);
      } else {
        grid.set(x, y, bands.shallowTile);
      }
    }
  }
}
