import type { Area } from '../../core/area';
import type { Position } from '../../core/position';
import type { Range } from '../../core/range';
import type { Rotation } from '../../core/rotation';
import type { TileValue } from '../../core/tile-value';
import type { TemplateCell } from './template-cell';
import type { TemplateTerrain } from './template-terrain';

/** A player-made room: a rectangular design that is placed in a dungeon as it is. */
export interface RoomTemplate {
  /** The design, as rows of cells. Rows are non-empty and equally long. */
  cells: TemplateCell[][];
  /** Names the template in error messages. */
  name?: string;
  /** Number of copies to place, a `Range` of at least 0. Defaults to exactly 1. */
  count?: Range;
  /** Clockwise rotations the template may be placed in. Defaults to `[0]`. */
  rotate?: Rotation[];
  /** Whether the template may also be placed mirrored left to right. Defaults to `false`. */
  mirror?: boolean;
  /** Acceptable targets. One is picked at random per copy; copies beyond the list are placed at random. */
  positions?: Position[];
  /** Rectangles of the map to place copies in, for copies that have no position: one is picked at random, and the copy's whole bounding box must lie inside it. Copies are placed anywhere if there are none. */
  areas?: Area[];
  /** How exactly positions are honored, from 0 (ignored) to 1 (exact if possible). Defaults to 1. */
  positionAccuracy?: number;
  /** Towns only (`placeBuildings`): where the template goes. `placeGraves` and `placeTombs` put every template along a path, and take `'street'` alone. `'street'` puts it on the frontage of a street, like a house, with an entrance facing the street; `'square'` on the frontage of a square of `placeSquares`, with an entrance facing the square; `'inSquare'` inside a square, on a spot that keeps a tile of the square all round it, with every exit and door opening onto the square. Defaults to `'street'`. The forest steps reject it, and the dungeon steps ignore it. */
  placement?: 'street' | 'square' | 'inSquare';
  /** Towns and graveyards only (`placeBuildings`, `placeGraves`, `placeTombs`): the tiles of open ground between the template's entrance and the street, the square or the path it faces, a `Range` of whole numbers of at least 0, drawn for each copy. Defaults to 0, where the entrance opens right onto it. Not with `placement: 'inSquare'`. The forest steps reject it, and the dungeon steps ignore it. */
  setback?: Range;
  /** Forests only, ignored by the dungeons and rejected in towns and graveyards: whether the template needs a clearing. It goes on a free clearing of the forest, centered, or on one of its own when there is none. Defaults to `false`, where it goes anywhere. */
  clearing?: boolean;
  /** Forests only, ignored by the dungeons and rejected in towns and graveyards: the chance that each copy is placed at all, from 0 to 1. Defaults to 1, where every copy is placed. */
  chance?: number;
  /** Forests only, ignored by the dungeons and rejected in towns and graveyards: how many tiles beyond the box of a template with a clearing of its own the trees take to thicken from none to their full density, a whole number of at least 0. The chance of a tree grows in equal steps, as for the `falloff` of a forest, so there is no bare rectangle. A template on a clearing of the forest has no margin. Defaults to 0. */
  margin?: number;
  /** Forests only (`placeTemplates`), ignored by the dungeons and rejected in towns and graveyards: the tiles besides free ground (the base tile and ground cover) that the template may stand on, such as `[Tile.Mud]` for a hut in the mud of a swamp, or `[Tile.ShallowWater, Tile.Reeds]` for one on stilts. A tile that a step reserved stays out of bounds. Defaults to none. */
  buildOn?: TileValue[];
  /** Forests only (`placeTemplates`), ignored by the dungeons and rejected in towns and graveyards: the ground the template is drawn to, which it may stand on besides free ground: `'grassland'` (outside the clearings), `'beach'`, `'clearing'` or `'road'`. A template with a `clearing` then makes one of its own there. On a map without that terrain it goes anywhere. Defaults to none. */
  terrain?: TemplateTerrain;
  /** Forests only, with a `terrain`: how strongly the template is drawn to it, from 0 to 1. At 1 it stands on the terrain with as many of its cells as it can, below that it may lie partly or wholly beside it, farther the lower the number, and 0 is as if it had no `terrain`. Defaults to 1. */
  affinity?: number;
}
