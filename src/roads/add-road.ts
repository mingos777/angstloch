import { growRoad } from './grow-road';
import type { Road } from './road';
import type { RoadMap } from './road-map';
import type { RoadSpec } from './road-spec';
import { stampGrownRoad } from './stamp-grown-road';

/**
 * Lays a road on the road map and returns it. Wherever its centerline runs
 * into the centerline of a road that is there already, it makes a junction.
 * Where the two share a stretch of tiles, that is one junction, at the first
 * of them. It ends before the blocked tiles of the map.
 */
export function addRoad(map: RoadMap, spec: RoadSpec): Road {
  return stampGrownRoad(map, spec, growRoad(map, spec), {
    x: Math.floor(spec.origin.x),
    y: Math.floor(spec.origin.y),
  });
}
