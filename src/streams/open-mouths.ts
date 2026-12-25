import type { RoadMap } from '../roads/road-map';
import { roadWidthAt } from '../roads/road-width-at';
import { stampRoadBrush } from '../roads/stamp-road-brush';
import { extendIntoSea } from './extend-into-sea';

/**
 * Finishes the water of the streams where they meet the sea: stamps every
 * stream that ends in the sea a little further, so that both of its banks reach
 * the water, and takes the tiles of the sea out of `covered`, so that it holds
 * the water of the streams alone.
 */
export function openMouths(map: RoadMap, sea: Uint8Array): void {
  const { mapWidth, mapHeight, covered } = map;
  for (const stream of map.roads) {
    const { points } = stream;
    const width = roadWidthAt(stream, points.length - 1);
    for (const { x, y } of extendIntoSea(
      points,
      width,
      sea,
      mapWidth,
      mapHeight,
    )) {
      stampRoadBrush(covered, mapWidth, mapHeight, x, y, width);
    }
  }
  for (let at = 0; at < covered.length; ++at) {
    if (sea[at] === 1) {
      covered[at] = 0;
    }
  }
}
