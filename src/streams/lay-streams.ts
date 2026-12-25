import { assertTile } from '../core/assert-tile';
import { Tile } from '../core/tile';
import { assertVerge } from '../roads/assert-verge';
import type { Road } from '../roads/road';
import { pruneVerge } from '../roads/prune-verge';
import type { MapStep } from '../pipeline/map-step';
import { makePermanent } from '../pipeline/make-permanent';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { rebuildSea } from '../shore/rebuild-sea';
import type { Shore } from '../shore/shore';
import type { LayStreamsOptions } from './lay-streams-options';
import { assertStreamOptions } from './assert-stream-options';
import { buildStreams } from './build-streams';
import { findMouthChannel } from './find-mouth-channel';

/**
 * A step that lays a stream or a river: a main stream from one border to the
 * other (or from a spring), with shallow banks, deep water in the middle
 * when it is wide enough, and tributaries. It paints over whatever is there,
 * then clears the trees of its verge. It adds `streams`, as roads whose
 * `points` run with the water, a tributary from its source to where it joins.
 *
 * With a `shore` in the state the main stream runs into the sea and ends at
 * the waterline, its mouth cutting across the sand. Its deep water goes on
 * through the shallows of the sea in a channel, up to the sea's own `deepTile`;
 * the sea is otherwise left as it is. The stream is turned round when it would
 * run out of the sea.
 *
 * It must come before the steps that lay roads, so that they can cross it,
 * and it throws when `roads` is already in the state. Throws a `RangeError`
 * at once for a bad option.
 */
export function layStreams(
  options: LayStreamsOptions = {},
): MapStep<{ roads?: unknown; shore?: Shore }, { streams: Road[] }> {
  const { shallowTile = Tile.ShallowWater, deepTile = Tile.DeepWater } =
    options;
  assertStreamOptions(options);
  assertTile('shallowTile', shallowTile);
  assertTile('deepTile', deepTile);
  assertVerge('layStreams', options);

  return step<{ roads?: unknown; shore?: Shore }, { streams: Road[] }>(
    'layStreams',
    { adds: ['streams'] },
    (state, { random }) => {
      if (state.roads !== undefined) {
        // the order is wrong however often the map is built again
        throw makePermanent(
          new TypeError(
            'Step "layStreams" must come before the steps that lay roads',
          ),
        );
      }
      const { grid } = state;
      const sea =
        state.shore && rebuildSea(state.shore, grid.width, grid.height);
      const laid = buildStreams(grid.width, grid.height, random, options, sea);
      for (let y = 0; y < grid.height; ++y) {
        for (let x = 0; x < grid.width; ++x) {
          const at = y * grid.width + x;
          if (laid.water[at]) {
            stampTile(state, x, y, laid.deep[at] ? deepTile : shallowTile);
          }
        }
      }
      if (sea) {
        const spec = {
          mapWidth: grid.width,
          mapHeight: grid.height,
          water: laid.water,
          sea,
          shoreWidth: options.shoreWidth ?? 1,
          isDeepSea: (at: number) =>
            grid.get(at % grid.width, Math.floor(at / grid.width)) === deepTile,
        };
        // all of them on the sea as it was laid, before any is painted
        const channels = laid.streams.map((stream) =>
          findMouthChannel(stream, spec),
        );
        for (let at = 0; at < sea.length; ++at) {
          if (channels.some((channel) => channel[at] === 1)) {
            stampTile(
              state,
              at % grid.width,
              Math.floor(at / grid.width),
              deepTile,
            );
          }
        }
      }
      if ((options.clearance ?? 0) + (options.falloff ?? 0) > 0) {
        pruneVerge(state, laid.water, options, random);
      }
      return { streams: laid.streams };
    },
  );
}
