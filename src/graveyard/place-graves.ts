import type { Area } from '../core/area';
import { assertFraction } from '../core/assert-fraction';
import { assertRange } from '../core/assert-range';
import { assertTile } from '../core/assert-tile';
import { assertWholeNumber } from '../core/assert-whole-number';
import type { Point } from '../core/point';
import { Tile } from '../core/tile';
import { assertAreaSpec } from '../pipeline/assert-area-spec';
import { isFree } from '../pipeline/is-free';
import type { MapStep } from '../pipeline/map-step';
import { placeAreas } from '../pipeline/place-areas';
import { stampTile } from '../pipeline/stamp-tile';
import { step } from '../pipeline/step';
import type { Avenue } from '../planting/avenue';
import { fillRow } from '../planting/fill-row';
import { findGridRows } from '../planting/find-grid-rows';
import { findTreeLine } from '../planting/find-tree-line';
import type { Hedge } from '../planting/hedge';
import type { Road } from '../roads/road';
import type { Street } from '../rooms/street';
import { createClearCheck } from './create-clear-check';
import { findApproaches } from './find-approaches';
import { findRoadRows } from './find-road-rows';
import { assertPathTemplate } from './assert-path-template';
import { layPathTemplates } from './lay-path-templates';
import { measurePathGround } from './measure-path-ground';
import type { PlaceGravesOptions } from './place-graves-options';
import type { PlacedRooms } from './placed-rooms';

/** What `placeGraves` uses from the steps before it. */
type GravesIn = Partial<
  PlacedRooms & {
    streets: Street[];
    roads: Road[];
    blocks: Area[];
    avenues: Avenue[];
    hedges: Hedge[];
    graves: Point[];
  }
>;

/** What `placeGraves` adds. */
type GravesOut = PlacedRooms & { graves: Point[] };

/**
 * A step that places graves: single tiles in a straight grid in each of the
 * `blocks` of `layStreets`, or in each section inside its `hedges`. The rows
 * run along its longer side, with their graves in line, `gap` tiles apart, and
 * a `passage` between two rows, and fill the whole of it. By chance the rows
 * stand in pairs (`double`), some graves in runs that touch (`family`), some a
 * tile off their place (`irregularity`), and some blocks have an empty end
 * (`unfinished`). `fill` leaves places empty, and trees stand on some of the
 * empty places (`trees`), but never on a passage or a gap.
 *
 * On a map without blocks the rows follow its `Road` tiles instead, whatever
 * laid them: the tiles at one distance from a road make a row, and each side
 * of each road, as `streets` and `roads` tell them, has `rows` of them.
 *
 * Graves and trees go on free ground only, `clearance` tiles clear of walls,
 * buildings, gates, hedges and the edge of the map, behind the trees of an
 * avenue, and never in
 * front of a door, a gate or an opening of a hedge. What is in the way leaves a
 * hole in a row and shifts nothing. Every place has a road or a passage beside
 * it, but nothing checks that a passage can be walked to, so where graves
 * block, some ground may be cut off.
 *
 * The `templates`, such as a chapel, come first, along the paths (see
 * `layPathTemplates`). The graves leave room round them, as round the tombs of
 * `placeTombs`, and between a front door and the path it faces. A copy that finds no spot throws a `TemplatePlacementError`,
 * which `pipeline` answers with a new map.
 *
 * It adds `graves`, and the templates as rooms of kind `'room'` to `rooms`,
 * `roomShapes` and `roomExits`, all appended to those of the steps before it.
 * The templates are reserved. The rest is not, but neither a grave nor one of its trees is ground cover, so no
 * later step builds over them. Throws a `RangeError` at once for a bad option.
 */
export function placeGraves(
  options: PlaceGravesOptions = {},
): MapStep<GravesIn, GravesOut> {
  const {
    gap = 1,
    passage = 1,
    double = 0,
    family = 0,
    irregularity = 0,
    fill = 0.9,
    unfinished = 0.3,
    rows = { min: 2, max: 4 },
    clearance = 1,
    trees = 0.1,
    treeTile = Tile.Tree,
    tile = Tile.Grave,
    templates = [],
    doorChance = 0.5,
    area = {},
    count,
  } = options;
  assertWholeNumber('gap', gap, 1);
  assertWholeNumber('passage', passage, 1);
  assertFraction('double', double);
  assertFraction('family', family);
  assertFraction('irregularity', irregularity);
  assertFraction('fill', fill);
  assertFraction('unfinished', unfinished);
  assertRange('rows', rows, 0);
  assertWholeNumber('clearance', clearance, 0);
  assertFraction('trees', trees);
  assertTile('treeTile', treeTile);
  assertTile('tile', tile);
  templates.forEach(assertPathTemplate);
  assertFraction('doorChance', doorChance);

  return step<GravesIn, GravesOut>(
    'placeGraves',
    {
      adds: ['graves', 'rooms', 'roomShapes', 'roomExits'],
      validate: (state) => {
        assertAreaSpec(area, count, state.grid.width, state.grid.height);
      },
    },
    (state, { random }) => {
      const { grid, blocks = [], hedges = [], avenues = [] } = state;
      const { width } = grid;
      const toPoint = (at: number): Point => ({
        x: at % width,
        y: Math.floor(at / width),
      });
      // the graves lie along paths, so an area may cover anything
      const boxes = placeAreas(state, random, area, count, {
        overlap: true,
        step: 'placeGraves',
      });

      const isClear = createClearCheck(state, hedges);
      const placed: PlacedRooms = {
        rooms: [...(state.rooms ?? [])],
        roomShapes: [...(state.roomShapes ?? [])],
        roomExits: [...(state.roomExits ?? [])],
      };
      for (const box of boxes) {
        layPathTemplates(
          state,
          random,
          templates,
          doorChance,
          { area: box, isClear },
          placed,
        );
      }
      const approaches = new Set(
        findApproaches(state, placed).map(({ x, y }) => y * width + x),
      );
      const isOpen = (spot: Point) =>
        isFree(state, spot.x, spot.y) &&
        !approaches.has(spot.y * width + spot.x) &&
        isClear(spot, clearance);

      const found =
        blocks.length > 0
          ? blocks
              .flatMap((block) => findPlots(block, hedges, avenues))
              .flatMap((plot) =>
                findGridRows(
                  plot,
                  width,
                  random,
                  { gap, passage, double, unfinished },
                  isOpen,
                ),
              )
          : findRoadRows(measurePathGround(state), width, random, {
              gap,
              passage,
              double,
              rows,
            });
      const filled = found.map((row) =>
        fillRow(row, random, { family, irregularity, fill }, (at) =>
          isOpen(toPoint(at)),
        ),
      );
      const inArea = ({ x, y }: Point) =>
        boxes.some(
          (box) =>
            x >= box.x &&
            y >= box.y &&
            x < box.x + box.width &&
            y < box.y + box.height,
        );
      const graves = filled
        .flatMap((row) => row.filled.map(toPoint))
        .filter(inArea);
      // the graves are all drawn by now, so the trees never move them
      const planted = filled
        .flatMap(({ empty }) => empty.map(toPoint))
        .filter((spot) => inArea(spot) && random() < trees);
      for (const { x, y } of graves) {
        stampTile(state, x, y, tile);
      }
      for (const { x, y } of planted) {
        stampTile(state, x, y, treeTile);
      }
      return { ...placed, graves: [...(state.graves ?? []), ...graves] };
    },
  );
}

/** The plots of land of a block, each with a grid of its own: the sections of its hedges, or else the whole of it, in from the trees of the avenues beside it. */
function findPlots(
  block: Area,
  hedges: readonly Hedge[],
  avenues: readonly Avenue[],
): Area[] {
  const hedge = hedges.find(
    ({ block: { x, y, width, height } }) =>
      x === block.x &&
      y === block.y &&
      width === block.width &&
      height === block.height,
  );
  if (hedge) {
    return hedge.sections;
  }
  const [top = 0, right = 0, bottom = 0, left = 0] = [0, 1, 2, 3].map(
    (side) => (findTreeLine(block, side, avenues) ?? -1) + 1,
  );
  return [
    {
      x: block.x + left,
      y: block.y + top,
      width: Math.max(0, block.width - left - right),
      height: Math.max(0, block.height - top - bottom),
    },
  ];
}
