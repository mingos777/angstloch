import type { Range } from '../core/range';
import type { AreaSpec } from '../pipeline/area-spec';
import type { RoomTemplate } from '../rooms/templates/room-template';

/** Options of `placeBuildings`. */
export interface PlaceBuildingsOptions {
  /** The width of a building along the road, its walls included, in whole tiles of at least 3. Drawn for each building, and cut down to the room there is, but never below `min`. Defaults to `{ min: 5, max: 8 }`. */
  frontage?: Range;
  /** The depth of a building away from the road, its walls included, in whole tiles of at least 3. Drawn for each building, and cut down to the room there is, but never below `min`. Defaults to `{ min: 4, max: 7 }`. */
  depth?: Range;
  /** The chance, from 0 to 1, that the next building along a road shares its side wall with the one before: 0 leaves every building free-standing, a tile apart, and 1 makes unbroken rows where there is room. Defaults to 0.7. */
  joined?: number;
  /** The chance, from 0 to 1, that a plot gets a building: a building that fits is left out by the chance `1 - fill`, and its footprint stays as it was, an empty plot that breaks a row. Templates are always placed. Defaults to 1, every plot built on. */
  fill?: number;
  /** The tiles kept free between the outer walls of a building, templates included, and the edge of the map, a whole number of at least 0. The edge of the step's `area` does not count. Defaults to 1. */
  margin?: number;
  /** The chance, from 0 to 1, that a building stands a tile back from the road, with ground in front of its door. Defaults to 0.15. */
  setbackChance?: number;
  /** The chance, from 0 to 1, that a building gets a back door, in the wall opposite its front, onto open ground. A building whose yard would be cut off gets a door into it whatever this says. Defaults to 0.25. */
  backDoors?: number;
  /** What a building does where it reaches a town wall of `layTownWall`: `'gap'` keeps a tile clear of it, as of a building it is not joined to, and `'merge'` uses the town wall as its own wall there, its back reaching the wall, like a house built against it; no door goes through the town wall. Either way a building keeps a tile clear of a gate. Other walls on the map are not town walls. Defaults to `'gap'`. */
  walls?: 'gap' | 'merge';
  /** The chance, from 0 to 1, that a block with a hedge round it (see `layHedges`) takes buildings, templates included, drawn for each: at most one behind each opening of the hedge, its door in line with it, a house with a garden. 0 leaves every such block a park. A square of `placeSquares` inside the hedge makes a yard of the ground round it, which takes buildings all round the square whatever this says. Defaults to 1. */
  hedged?: number;
  /** What the buildings stand along: `'roads'` is every road, street and square, `'squares'` only the squares of `placeSquares`, such as a farmyard, whether or not they lie inside a hedge, so that no lane and no opening of a hedge gets a building. Templates go where their own `placement` says either way. Defaults to `'roads'`. */
  along?: 'roads' | 'squares';
  /** The size of a room inside a building, as the sides of its floor in whole tiles, at least 1: a room is split in two by an inner wall while a side is longer than `max`, and no wall leaves a side shorter than `min`. Defaults to `{ min: 2, max: 4 }`. */
  roomSize?: Range;
  /** The chance, from 0 to 1, that the opening in an inner wall, or an `Exit` cell of a template, is a `Door` rather than a plain gap of `Floor`. The doors in the outer walls of the other buildings are always doors. Defaults to 0.5. */
  doorChance?: number;
  /** Room templates for special buildings, such as a town hall, a church or a guildhall, placed before every other building, in the order of the list, each copy on the frontage of a street with an entrance (an `Exit` or `Door` that leads outside) facing it. They take their own fields `placement` and `setback`, and the dungeons' and the forest's (`positions`, `areas`, `positionAccuracy`, `clearing`, `chance`, `margin`) are rejected. Defaults to none. */
  templates?: RoomTemplate[];
  /** The size of the part of the map to build in. Defaults to the whole map. A smaller area goes on a random spot, which may cover anything, such as the roads it builds along. `plots` cannot be used, since a plot holds no road. */
  area?: AreaSpec;
  /** How many areas to build in, a `Range` of whole numbers of at least 0. One is picked. Defaults to `{ min: 1, max: 1 }`. */
  count?: Range;
}
