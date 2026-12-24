import type { BaseOptions } from '../core/base-options';
import type { PlaceTemplatesOptions } from '../forest/place-templates-options';
import type { PlantTreesOptions } from '../forest/plant-trees-options';
import type { LayFootbridgesOptions } from '../streams/lay-footbridges-options';
import type { LayStreamsOptions } from '../streams/lay-streams-options';
import type { FloodSwampOptions } from '../wetlands/flood-swamp-options';

/**
 * The options of a swamp that are not its size or its randomness: one key per
 * step of the swamp, each holding the options of that step.
 */
export interface SwampStepOptions {
  /** The trees, planted before the flood: the noise and the density of the woods, and the tile to plant. See `plantTrees`. Defaults to the defaults of that step. */
  trees?: Omit<PlantTreesOptions, 'area' | 'count'>;
  /** A stream or river through the swamp, laid before the flood, which leaves its water as it is but deepens its banks where they run through a deep pool. See `layStreams`. Defaults to no streams. */
  streams?: LayStreamsOptions;
  /** The flood: the water, the reeds, the mud and the trees left standing in the water. See `floodSwamp`. Defaults to the defaults of that step. */
  swamp?: FloodSwampOptions;
  /** Templates to place: a hut, a ruin, a shrine. They keep to dry ground unless their `buildOn` lists the mud or the water. See `placeTemplates`. Defaults to none. */
  templates?: PlaceTemplatesOptions;
  /** Footbridges across the streams, to join the land that the water cuts apart, and the least number of bridges. See `layFootbridges`. A footbridge may end in the swamp's shallows, but never in a deep pool. Only used when there are `streams`, and then on by default. `false` leaves the footbridges out. */
  footbridges?: LayFootbridgesOptions | false;
}

/** The options of `generateSwamp`. */
export interface SwampOptions extends BaseOptions, SwampStepOptions {}
