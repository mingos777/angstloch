import type { Point } from '../core/point';
import { cutAtBlocked } from './cut-at-blocked';
import type { Road } from './road';
import type { RoadMap } from './road-map';
import type { RoadSpec } from './road-spec';
import { stampRoad } from './stamp-road';
import { stampRoadBrush } from './stamp-road-brush';

/**
 * Lays a road along the centerline that was grown for it, reshaped when the
 * spec asks for it. On a map with `blocked` tiles the road is cut to the
 * stretch round its `origin` that keeps off them, before it is reshaped and
 * after, and stamped a little past the cut, so that it reaches them over all
 * of its width; `collectLaidRoads` takes the blocked tiles out again. A road
 * with no open tile is laid with no points.
 */
export function stampGrownRoad(
  map: RoadMap,
  spec: Pick<RoadSpec, 'kind' | 'reshape' | 'widen' | 'width'>,
  grown: Point[],
  origin: Point,
): Road {
  const { kind, width, reshape, widen } = spec;
  if (!map.blocked) {
    const points = reshape
      ? reshape(grown, width, { start: false, end: false })
      : grown;
    return stampRoad(map, kind, width, points, widen?.(points));
  }
  const cut = cutAtBlocked(map, grown, origin, width);
  const again =
    reshape && cut.points.length > 0
      ? cutAtBlocked(
          map,
          reshape(cut.points, width, {
            start: cut.beyondStart.length > 0,
            end: cut.beyondEnd.length > 0,
            attached:
              (map.owner[origin.y * map.mapWidth + origin.x] ?? -1) === -1
                ? undefined
                : origin,
          }),
          origin,
          width,
        )
      : { ...cut, beyondStart: [], beyondEnd: [] };
  const road = stampRoad(map, kind, width, again.points, widen?.(again.points));

  const same = (one: Point | undefined, other: Point | undefined) =>
    one !== undefined && one.x === other?.x && one.y === other.y;
  for (const { x, y } of [
    ...again.beyondStart,
    ...again.beyondEnd,
    // the first cut still counts where the road kept its end
    ...(same(again.points[0], cut.points[0]) ? cut.beyondStart : []),
    ...(same(again.points.at(-1), cut.points.at(-1)) ? cut.beyondEnd : []),
  ]) {
    stampRoadBrush(map.covered, map.mapWidth, map.mapHeight, x, y, width);
  }
  return road;
}
