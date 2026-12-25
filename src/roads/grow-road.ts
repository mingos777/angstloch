import type { Point } from '../core/point';
import { growCenterline } from './grow-centerline';
import { joinTiles } from './join-tiles';
import type { RoadMap } from './road-map';
import type { RoadSpec } from './road-spec';

/**
 * Grows the centerline of the next road of the road map, without laying it: the
 * same map and spec always grow the same one. It may run over blocked tiles.
 */
export function growRoad(
  map: RoadMap,
  spec: Pick<
    RoadSpec,
    'angle' | 'directions' | 'maxLength' | 'origin' | 'windiness'
  >,
): Point[] {
  const { mapWidth, mapHeight, noise, roads } = map;
  const grow = (direction: 1 | -1) =>
    growCenterline({
      mapWidth,
      mapHeight,
      origin: spec.origin,
      angle: spec.angle,
      windiness: spec.windiness ?? map.windiness,
      noise,
      direction,
      // a different row of the noise for every road, so that they bend differently
      lane: 0.5 + roads.length * 7.31,
      maxLength: spec.maxLength,
    });
  const backwards = spec.directions.includes(-1) ? grow(-1).reverse() : [];
  const forwards = spec.directions.includes(1) ? grow(1) : [];
  return joinTiles([...backwards, spec.origin, ...forwards]);
}
