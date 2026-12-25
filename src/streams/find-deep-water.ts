import type { Road } from '../roads/road';
import { stampRoadBrush } from '../roads/stamp-road-brush';
import { traceStreamBrush } from './trace-stream-brush';

/**
 * Finds the deep water of the streams: for each, a band along its centerline
 * that is `shoreWidth` tiles narrower than the stream on each side. A stream
 * that is no wider than twice `shoreWidth` has none there. Returns one byte per
 * tile, row by row, 1 where the water is deep. With a `sea` the band runs on
 * into it, like the stream; the tiles it takes there are not the stream's.
 */
export function findDeepWater(
  streams: readonly Road[],
  mapWidth: number,
  mapHeight: number,
  shoreWidth: number,
  sea?: Uint8Array,
): Uint8Array {
  const deep = new Uint8Array(mapWidth * mapHeight);
  for (const stream of streams) {
    for (const { x, y, width } of traceStreamBrush(
      stream,
      mapWidth,
      mapHeight,
      sea,
    )) {
      const core = width - 2 * shoreWidth;
      if (core >= 1) {
        stampRoadBrush(deep, mapWidth, mapHeight, x, y, core);
      }
    }
  }
  return deep;
}
