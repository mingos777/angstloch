import type { Point } from '../core/point';
import { extendPastBorder } from '../roads/extend-past-border';
import type { Road } from '../roads/road';
import { roadWidthAt } from '../roads/road-width-at';
import { extendIntoSea } from './extend-into-sea';

/**
 * Lists the tiles the brush of a stream is stamped on, each with the width of
 * the stream there: its centerline, the stretches past the border of the map
 * and, with a `sea`, the one that carries it on into it.
 */
export function traceStreamBrush(
  stream: Road,
  mapWidth: number,
  mapHeight: number,
  sea?: Uint8Array,
): (Point & { width: number })[] {
  const { points } = stream;
  const last = roadWidthAt(stream, points.length - 1);
  const at = (width: number) => (tile: Point) => ({ ...tile, width });
  return [
    ...points.map((tile, index) => at(roadWidthAt(stream, index))(tile)),
    // only a stream that ends inside the map is wider at its end than elsewhere
    ...extendPastBorder(points, mapWidth, mapHeight).map(at(stream.width)),
    ...(sea
      ? extendIntoSea(points, last, sea, mapWidth, mapHeight).map(at(last))
      : []),
  ];
}
