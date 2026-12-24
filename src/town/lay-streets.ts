import type { Area } from '../core/area';
import type { TownSide } from '../rooms/town-side';
import { Tile } from '../core/tile';
import { assertAreaSpec } from '../pipeline/assert-area-spec';
import type { MapStep } from '../pipeline/map-step';
import { placeAreas } from '../pipeline/place-areas';
import type { Plot } from '../pipeline/plot';
import { Reserve } from '../pipeline/reserve';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import { assertLayStreetsOptions } from './assert-lay-streets-options';
import type { LayStreetsOptions } from './lay-streets-options';
import { planStreets } from './plan-streets';
import type { StreetSettings } from './plan-streets';
import type { Street } from '../rooms/street';
import type { StreetEnd } from './street-end';
import type { Room } from '../rooms/room';
import type { TownWall } from '../rooms/town-wall';
import type { PlanGate } from './plan-streets';

/** What `layStreets` adds to the state. */
export interface AddedStreets {
  /** Every street, main streets and lanes, those of the steps before first. */
  streets: Street[];
  /** The blocks between the streets, as rectangles of the ground they leave. */
  blocks: Area[];
  /** Where the streets run off the open sides of their areas. */
  streetEnds: StreetEnd[];
  /** The plots of ground, those of the steps before first: each block is one, of kind `'block'`. */
  plots: Plot[];
}

/**
 * A step that lays the streets of a town, as `Road`, and cuts the ground
 * between them into blocks. Main streets run in from the open sides
 * (`openSides`): the first, the spine, across the whole area, and the other
 * from each open side across it to the spine. Then lanes cut what is left into
 * blocks, each across its longer side, until a block is no deeper than
 * `blockDepth.max` and no longer than `blockLength`, or has no room for a lane.
 * Every lane meets a street, so the streets are joined. A street that heads
 * for a side that is not open stops a few tiles short of it, and with
 * `irregularity` the streets move off the middle of what they cut and some
 * lanes end short of a street, in dead ends.
 *
 * With a square of `placeSquares` in its area (the first one, in `rooms`,
 * that lies wholly in it), the main streets lead to the square instead: one
 * from each open side, flush with a corner of the square, in a pinwheel, the
 * way round picked at random, and the lanes may meet the square as they meet
 * a street.
 *
 * It paints over every tile that is not reserved, and reserves nothing. Every
 * block is also marked as a plot of kind `'block'`, for the `area.plots` of a
 * later step. It uses `streets`, `blocks`, `streetEnds` and `plots` from the
 * steps before it, and adds them again with its own appended, in the coordinates of the map. Throws a
 * `RangeError` at once for a bad option.
 */
export function layStreets(
  options: LayStreetsOptions = {},
): MapStep<
  Partial<AddedStreets & { rooms: Room[]; townWalls: TownWall[] }>,
  AddedStreets
> {
  assertLayStreetsOptions(options);
  const { area = {}, count } = options;
  const settings: StreetSettings = {
    openSides: options.openSides ?? ['top', 'right', 'bottom', 'left'],
    mainWidth: options.mainWidth ?? { min: 3, max: 3 },
    laneWidth: options.laneWidth ?? { min: 1, max: 2 },
    blockDepth: options.blockDepth ?? { min: 6, max: 14 },
    blockLength: options.blockLength ?? 24,
    irregularity: options.irregularity ?? 0.3,
  };
  const throughGates = options.throughGates ?? true;
  const wallStreet = options.wallStreet ?? false;

  return step<
    Partial<AddedStreets & { rooms: Room[]; townWalls: TownWall[] }>,
    AddedStreets
  >(
    'layStreets',
    {
      adds: ['streets', 'blocks', 'streetEnds', 'plots'],
      validate: (state) => {
        assertAreaSpec(area, count, state.grid.width, state.grid.height);
      },
    },
    (state, { random }) => {
      const boxes = placeAreas(state, random, area, count, {
        step: 'layStreets',
      });
      const added: AddedStreets = {
        streets: [...(state.streets ?? [])],
        blocks: [...(state.blocks ?? [])],
        streetEnds: [...(state.streetEnds ?? [])],
        // with the claims of this step
        plots: [...(state.plots ?? [])],
      };
      const { grid, reserved } = state;
      for (const box of boxes) {
        const within = (inner: Area, outer: Area) =>
          inner.x >= outer.x &&
          inner.y >= outer.y &&
          inner.x + inner.width <= outer.x + outer.width &&
          inner.y + inner.height <= outer.y + outer.height;
        // the streets are planned inside the first wall in the area
        const wall = (state.townWalls ?? []).find((town) =>
          within(town.area, box),
        );
        const plot = wall ? wall.interior : box;
        // the first square that lies wholly in it, in its coordinates
        const square = (state.rooms ?? []).find(
          (room) => room.kind === 'square' && within(room, plot),
        );
        const gates: PlanGate[] = (wall?.gates ?? []).map(
          ({ side, area: gate }) =>
            side === 'top' || side === 'bottom'
              ? { side, at: gate.x - plot.x, width: gate.width }
              : { side, at: gate.y - plot.y, width: gate.height },
        );
        const plan = planStreets(plot.width, plot.height, random, settings, {
          ...(square && {
            square: {
              x: square.x - plot.x,
              y: square.y - plot.y,
              width: square.width,
              height: square.height,
            },
          }),
          walled: wall?.sides ?? [],
          gates,
          wallStreet,
        });
        // in the coordinates of the map
        const shift = <T extends { x: number; y: number }>(local: T): T => ({
          ...local,
          x: local.x + plot.x,
          y: local.y + plot.y,
        });
        const paint = (tiles: Area) => {
          for (let y = tiles.y; y < tiles.y + tiles.height; ++y) {
            for (let x = tiles.x; x < tiles.x + tiles.width; ++x) {
              if (reserved[y * grid.width + x] === Reserve.None) {
                stampTile(state, x, y, Tile.Road);
              }
            }
          }
        };
        for (const street of plan.streets) {
          const tiles = shift(street.area);
          paint(tiles);
          added.streets.push({ ...street, area: tiles });
        }
        // on through each gate, out to the edge of the area
        for (const { side, area: gate } of throughGates
          ? (wall?.gates ?? [])
          : []) {
          const outside = outsideGate(gate, side, box);
          if (outside) {
            paint(outside);
            const horizontal = side === 'left' || side === 'right';
            added.streets.push({
              rank: 'main',
              orientation: horizontal ? 'horizontal' : 'vertical',
              width: horizontal ? outside.height : outside.width,
              area: outside,
            });
          }
          const edge = outside ?? gate;
          added.streetEnds.push({
            side,
            x: side === 'right' ? edge.x + edge.width - 1 : edge.x,
            y: side === 'bottom' ? edge.y + edge.height - 1 : edge.y,
            width:
              side === 'left' || side === 'right' ? edge.height : edge.width,
          });
        }
        const blocks = plan.blocks.map(shift);
        added.blocks.push(...blocks);
        added.plots.push(
          ...blocks.map((block) => ({ kind: 'block', area: { ...block } })),
        );
        added.streetEnds.push(...plan.ends.map(shift));
      }
      return added;
    },
  );
}

/** The tiles from the outer face of a gate on `side` out to the edge of `box`, or nothing when the gate is on that edge. */
function outsideGate(gate: Area, side: TownSide, box: Area): Area | undefined {
  const found: Area =
    side === 'top'
      ? { x: gate.x, y: box.y, width: gate.width, height: gate.y - box.y }
      : side === 'bottom'
        ? {
            x: gate.x,
            y: gate.y + gate.height,
            width: gate.width,
            height: box.y + box.height - gate.y - gate.height,
          }
        : side === 'left'
          ? { x: box.x, y: gate.y, width: gate.x - box.x, height: gate.height }
          : {
              x: gate.x + gate.width,
              y: gate.y,
              width: box.x + box.width - gate.x - gate.width,
              height: gate.height,
            };
  return found.width > 0 && found.height > 0 ? found : undefined;
}
