import type { Range } from '../core/range';
import type { AreaSpec } from '../pipeline/area-spec';
import type { TownSide } from '../rooms/town-side';

/** Options of `layStreets`. */
export interface LayStreetsOptions {
  /** The sides of the area the streets run off, towards whatever lies beyond: the main streets start there, and so may lanes. A street never reaches any other side; it stops a few tiles short. A side with a town wall is never open, whatever this says. Defaults to all four. */
  openSides?: readonly TownSide[];
  /** The width of a main street in whole tiles of at least 1, drawn for each, and cut down to what the area has room for. Defaults to `{ min: 3, max: 3 }`. */
  mainWidth?: Range;
  /** The width of a lane in whole tiles of at least 1, drawn for each, and cut down to what the block has room for. Defaults to `{ min: 1, max: 2 }`. */
  laneWidth?: Range;
  /** The depth of a block, its shorter side, in whole tiles of at least 1: a block is cut by a lane while both its sides are longer than `max`, and no street leaves a block with a side shorter than `min`. Defaults to `{ min: 6, max: 14 }`. */
  blockDepth?: Range;
  /** The length of a block, its longer side, in whole tiles of at least 1: a block is cut by a lane across it while it is longer. Defaults to 24. */
  blockLength?: number;
  /** How far the town is from a planned grid, from 0 to 1: it moves the streets away from the middle of what they cut, so that streets that would cross meet at two T-junctions instead, and gives a lane the chance `irregularity / 4` to end short of the street it heads for, in a dead end. At 0 every street cuts its block in half. Defaults to 0.3. */
  irregularity?: number;
  /** Whether the main street of each gate of a town wall goes on through it, out to the edge of the area, as a street end there. Without a wall it has no effect. Defaults to `true`. */
  throughGates?: boolean;
  /** Whether a lane runs along the inside of every side of a town wall, which the gates and the lanes open onto. Without a wall it has no effect. Defaults to `false`. */
  wallStreet?: boolean;
  /** The size of the part of the map to lay the streets in. Defaults to the whole map. A smaller area goes on a random free spot, and its open sides are its own. */
  area?: AreaSpec;
  /** How many towns to lay, each in an area of its own, a `Range` of whole numbers of at least 0. One is picked. Defaults to `{ min: 1, max: 1 }`, or to every open plot with `area.plots`. */
  count?: Range;
}
