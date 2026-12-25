import type { Range } from '../core/range';
import type { TileValue } from '../core/tile-value';
import type { Verge } from '../roads/verge';

/** Options of `layYardTracks`: the track, its tile, and the verge that is kept clear of ground cover beside it (`clearance`, `falloff`, `distance`). */
export interface LayYardTracksOptions extends Verge {
  /** The width of a track in whole tiles of at least 1, drawn for each. The gaps between the buildings round a yard are often a tile wide, so a wider track needs more room. Defaults to `{ min: 1, max: 1 }`. */
  width?: Range;
  /** How much a track winds, from 0 (straight) to 1, as a road of `layRoads` does. Defaults to 0.5. */
  windiness?: number;
  /** The direction a track leaves its yard in, in degrees, clockwise from east, or as near to it as the buildings let it. `'random'` takes any. Defaults to `'random'`. */
  angle?: number | 'random';
  /** The tile of a track: any `Tile` value, or a tile of the game's own (a `TileValue`). Tiles that are `Tile.Road` already, such as the lanes it crosses, stay as they are. Defaults to `Tile.Road`. */
  roadTile?: TileValue;
}
