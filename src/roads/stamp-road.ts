import type { Road } from './road';
import type { RoadKind } from './road-kind';
import type { RoadMap } from './road-map';
import { extendPastBorder } from './extend-past-border';
import { roadWidthAt } from './road-width-at';
import { stampRoadBrush } from './stamp-road-brush';

/**
 * Lays a road along the given centerline tiles on the road map and returns
 * it. Wherever its centerline runs into the centerline of a road that is
 * there already, it makes a junction. Where the two share a stretch of tiles,
 * that is one junction, at the first of them. With `widths`, one for every
 * tile, the road is as wide at each as they say.
 */
export function stampRoad(
  map: RoadMap,
  kind: RoadKind,
  width: number,
  points: Road['points'],
  widths?: number[],
): Road {
  const { mapWidth, mapHeight, roads } = map;
  const index = roads.length;
  const road: Road = { kind, width, ...(widths && { widths }), points };
  let touching = false;
  for (const [step, tile] of points.entries()) {
    stampRoadBrush(
      map.covered,
      mapWidth,
      mapHeight,
      tile.x,
      tile.y,
      roadWidthAt(road, step),
    );
    const at = tile.y * mapWidth + tile.x;
    const owner = map.owner[at] ?? -1;
    const shared = owner !== -1 && owner !== index;
    if (shared && !touching) {
      map.junctions.push({ x: tile.x, y: tile.y });
    }
    touching = shared;
    if (owner === -1) {
      map.owner[at] = index;
    }
  }
  // the road goes on past the border, so that the border cuts it cleanly
  for (const tile of extendPastBorder(points, mapWidth, mapHeight)) {
    stampRoadBrush(map.covered, mapWidth, mapHeight, tile.x, tile.y, width);
  }

  roads.push(road);
  return road;
}
