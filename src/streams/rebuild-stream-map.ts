import type { Road } from '../roads/road';
import type { RoadMap } from '../roads/road-map';
import { stampRoad } from '../roads/stamp-road';
import { openMouths } from './open-mouths';
import { runsIntoSea } from './runs-into-sea';
import type { StreamLayout } from './stream-layout';

/**
 * Works out the streams as `buildStreams` laid them from the `streams` extra
 * that `layStreams` reports: the tributaries run again from where they join,
 * the way they were grown, and every stream is stamped on a road map of its
 * own, brush and the stretch past the border included, so that `water` is
 * the same. The `deep` water is left out, since only `layStreams` needs it.
 * The map's noise is flat, since nothing that works with streams bends roads
 * by it. On a map with a shore it needs the `sea` the streams were laid with
 * (see `rebuildSea`), which `water` then leaves out.
 */
export function rebuildStreamMap(
  streams: readonly Road[],
  mapWidth: number,
  mapHeight: number,
  sea?: Uint8Array,
): StreamLayout {
  const map: RoadMap = {
    mapWidth,
    mapHeight,
    windiness: 0,
    noise: () => 0,
    covered: new Uint8Array(mapWidth * mapHeight),
    owner: new Int32Array(mapWidth * mapHeight).fill(-1),
    roads: [],
    junctions: [],
  };
  for (const { kind, width, widths, points } of streams) {
    const isTributary =
      kind === 'branch' && !runsIntoSea(points, mapWidth, sea);
    stampRoad(
      map,
      kind,
      width,
      isTributary ? [...points].reverse() : points,
      isTributary ? widths && [...widths].reverse() : widths,
    );
  }
  if (sea) {
    openMouths(map, sea);
  }
  return {
    map,
    streams: streams.map((stream) => ({ ...stream })),
    water: map.covered,
  };
}
