import { isFree } from '../pipeline/is-free';
import type { MapState } from '../pipeline/map-state';
import { Reserve } from '../pipeline/reserve';
import { rebuildRoadMap } from '../roads/rebuild-road-map';
import type { Road } from '../roads/road';
import type { TemplateTerrain } from '../rooms/templates/template-terrain';
import { rebuildSea } from '../shore/rebuild-sea';
import { rebuildShoreMask } from '../shore/rebuild-shore-mask';
import type { Shore } from '../shore/shore';
import { rebuildStreamMap } from '../streams/rebuild-stream-map';
import type { Clearing } from './clearing';
import { isInClearing } from './is-in-clearing';

/** The extras of the outdoor steps that tell the terrains apart, each left out when its step has not run. */
export interface TerrainExtras {
  clearings?: Clearing[];
  roads?: Road[];
  shore?: Shore;
  streams?: Road[];
}

/**
 * Finds the tiles of a terrain on the map as it stands, from the grid and the
 * extras of the steps before: a byte per tile, row by row, 1 for the terrain.
 * Water and bridges belong to none, and neither do reserved tiles, such as
 * those of a template. The tiles of a clearing are the bare ones inside its
 * oval, since its ragged edge is not on record. A terrain that the map does not
 * have is all 0.
 */
export function findTerrain(
  state: Pick<MapState, 'grid' | 'base' | 'prunable' | 'reserved'> &
    TerrainExtras,
  terrain: TemplateTerrain,
): Uint8Array {
  const { width, height } = state.grid;
  const mask = (holds: (at: number, x: number, y: number) => boolean) =>
    Uint8Array.from({ length: width * height }, (_, at) =>
      state.reserved[at] === Reserve.None &&
      holds(at, at % width, Math.floor(at / width))
        ? 1
        : 0,
    );
  const water = () =>
    state.streams &&
    rebuildStreamMap(
      state.streams,
      width,
      height,
      state.shore && rebuildSea(state.shore, width, height),
    ).water;
  const inClearing = (x: number, y: number) =>
    (state.clearings ?? []).some((clearing) => isInClearing(clearing, x, y));

  switch (terrain) {
    case 'grassland':
      return mask((_, x, y) => isFree(state, x, y) && !inClearing(x, y));
    case 'clearing':
      return mask(
        (at, x, y) =>
          isFree(state, x, y) && state.prunable[at] !== 1 && inClearing(x, y),
      );
    case 'beach': {
      // a stream has covered the sand at its mouth
      const wet = water();
      const sand = new Uint8Array(width * height);
      for (const { x, y } of state.shore?.sand ?? []) {
        sand[y * width + x] = 1;
      }
      return mask((at) => sand[at] === 1 && wet?.[at] !== 1);
    }
    case 'road': {
      const wet = water();
      const shore = state.shore && rebuildShoreMask(state.shore, width, height);
      // the noise only bends new roads, so it needs no randomness
      const { covered } = rebuildRoadMap(
        state.roads ?? [],
        width,
        height,
        () => 0,
      );
      return mask(
        (at) => covered[at] === 1 && wet?.[at] !== 1 && shore?.[at] !== 1,
      );
    }
  }
}
