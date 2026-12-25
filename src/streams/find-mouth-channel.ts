import type { Point } from '../core/point';
import type { Road } from '../roads/road';
import { roadDistance } from '../roads/road-distance';
import { roadWidthAt } from '../roads/road-width-at';
import { stampRoadBrush } from '../roads/stamp-road-brush';
import { traceMouthLine } from './trace-mouth-line';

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
 * mouth, along a line that goes on the way the stream runs and bends to the deep
 * sea (see `traceMouthLine`). It keeps `shoreWidth`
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

  const line = traceMouthLine(stream.points, sea, mapWidth, isDeepSea);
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
