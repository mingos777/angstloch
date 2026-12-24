import type { Range } from '../core/range';
import type { TileValue } from '../core/tile-value';
import type { AreaSpec } from '../pipeline/area-spec';
import type { RoomTemplate } from '../rooms/templates/room-template';

/** Options of `placeTombs`. */
export interface PlaceTombsOptions {
  /** How many tombs to build, a `Range` of whole numbers of at least 0, not counting the `templates`. A tomb that finds no spot is left out. Defaults to `{ min: 1, max: 4 }`. */
  count?: Range;
  /** The width of a tomb along its path, its walls included, a `Range` of whole numbers of at least 3, drawn for each. Defaults to `{ min: 3, max: 6 }`. */
  width?: Range;
  /** The depth of a tomb away from its path, its walls included, a `Range` of whole numbers of at least 3, drawn for each. Defaults to `{ min: 3, max: 5 }`. */
  depth?: Range;
  /** How many tiles of open ground lie between the door of a tomb and its path, a `Range` of whole numbers of at least 0, drawn for each. Defaults to `{ min: 0, max: 2 }`. */
  setback?: Range;
  /** The chance, from 0 to 1, that each spot for a grave along the inner walls holds one. Defaults to 0.7. */
  burials?: number;
  /** The tile of the graves inside: any `Tile` value, or a tile of the game's own (a `TileValue`). Defaults to `Tile.Grave`. */
  tile?: TileValue;
  /** Room templates for special buildings, such as a chapel or a family vault, placed before the tombs: along the paths, each copy with an entrance (an `Exit` or `Door` that leads outside) that faces one, its own `setback` away. They get no graves but their own. The fields of the dungeons and the forest (`positions`, `areas`, `positionAccuracy`, `clearing`, `chance`, `margin`, `buildOn`) and the `placement` in a square are rejected. Defaults to none. */
  templates?: RoomTemplate[];
  /** The chance, from 0 to 1, that an `Exit` cell of a template is a `Door` rather than a plain gap of `Floor`. The door of a tomb is always a `Door`. Defaults to 0.5. */
  doorChance?: number;
  /** The size of the one part of the map to build in. Defaults to the whole map. A smaller area goes on a random spot, which may cover anything. The paths may lie outside it. */
  area?: AreaSpec;
}
