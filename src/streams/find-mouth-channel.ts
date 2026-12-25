import type { Point } from '../core/point';
import type { Road } from '../roads/road';
import { roadDistance } from '../roads/road-distance';
import { roadWidthAt } from '../roads/road-width-at';
import { stampRoadBrush } from '../roads/stamp-road-brush';
import { traceTiles } from '../roads/trace-tiles';

/** What `findMouthChannel` works on, with a byte per tile, row by row, in every mask. */
export interface MouthChannelSpec {
  mapWidth: number;
  mapHeight: number;
  /** The water of the streams, without the sea. */
  water: Uint8Array;
  /** The sea, shallow and deep. */
  sea: Uint8Array;
  /** How many tiles of shallow water the stream has on each side. */
  shoreWidth: number;
  /** Whether a tile of the sea is deep. */
  isDeepSea: (at: number) => boolean;
}

/**
 * Finds the deep channel that joins the deep water of a stream to that of the
 * sea, through the shallows between them: as wide as the deep water at the
 * mouth, straight to the nearest deep tile of the sea. It keeps `shoreWidth`
 * tiles off the land beside the mouth, but for the line in its middle, which
 * never breaks. Returns a byte per tile, 1 for the tiles of the sea it takes.
 * There is none when the stream does not end in the sea, has no deep water
 * there, or the sea has none.
 */
export function findMouthChannel(
  stream: Road,
  spec: MouthChannelSpec,
): Uint8Array {
  const { mapWidth, mapHeight, water, sea, shoreWidth, isDeepSea } = spec;
  const channel = new Uint8Array(sea.length);
  const key = ({ x, y }: Point) => y * mapWidth + x;
  const mouth = stream.points.at(-1);
  const core = roadWidthAt(stream, stream.points.length - 1) - 2 * shoreWidth;
  if (!mouth || core < 1 || sea[key(mouth)] !== 1) {
    return channel;
  }

  // the nearest deep tile that a straight line reaches without leaving the sea
  let line: Point[] = [];
  let nearest = Infinity;
  for (let at = 0; at < sea.length; ++at) {
    const tile = { x: at % mapWidth, y: Math.floor(at / mapWidth) };
    const away = Math.hypot(tile.x - mouth.x, tile.y - mouth.y);
    if (away < nearest && sea[at] === 1 && isDeepSea(at)) {
      const tiles = traceTiles(mouth, tile);
      if (tiles.every((passed) => sea[key(passed)] === 1)) {
        line = tiles;
        nearest = away;
      }
    }
  }

  for (const { x, y } of line) {
    stampRoadBrush(channel, mapWidth, mapHeight, x, y, core);
  }
  const land = sea.map((wet, at) => (wet === 1 || water[at] === 1 ? 0 : 1));
  const toLand = roadDistance(
    land,
    mapWidth,
    mapHeight,
    'chebyshev',
    shoreWidth,
  );
  for (let at = 0; at < channel.length; ++at) {
    if (sea[at] !== 1 || (toLand[at] ?? Infinity) <= shoreWidth) {
      channel[at] = 0;
    }
  }
  for (const tile of line) {
    channel[key(tile)] = 1;
  }
  return channel;
}
