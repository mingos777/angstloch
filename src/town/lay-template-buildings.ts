import type { Area } from '../core/area';
import { DIRECTIONS } from '../core/directions';
import type { Point } from '../core/point';
import { randomInt } from '../core/random-int';
import type { Random } from '../core/random';
import { shuffle } from '../core/shuffle';
import { Tile } from '../core/tile';
import { isFree } from '../pipeline/is-free';
import type { MapState } from '../pipeline/map-state';
import { Reserve } from '../pipeline/reserve';
import { reserveTile } from '../pipeline/reserve-tile';
import { stampTile } from '../pipeline/stamp-tile';
import type { BuildingSide } from '../rooms/building-side';
import { createTemplateVariants } from '../rooms/templates/create-template-variants';
import { findTemplateExits } from '../rooms/templates/find-template-exits';
import type { RoomTemplate } from '../rooms/templates/room-template';
import { TemplateCell } from '../rooms/templates/template-cell';
import { TemplatePlacementError } from '../rooms/templates/template-placement-error';
import type { TemplateVariant } from '../rooms/templates/template-variant';
import type { LaidBuilding } from './lay-buildings';
import { TownWallTile } from './town-wall-tile';

/** The side of a building that faces each of `DIRECTIONS`, the way out of its front door. */
const SIDES: readonly BuildingSide[] = ['top', 'right', 'bottom', 'left'];

/** A way to place a copy: a variant, with its box's corner at a spot, and the entrance it opens onto the street through. */
interface Spot {
  variant: TemplateVariant;
  x: number;
  y: number;
  entrance: Point;
  direction: number;
}

/**
 * Places the templates of a town before any other building, in the order of
 * the list. With `placement: 'inSquare'` a copy stands inside one of the
 * `squares`, at a random spot that keeps a tile of the square all round it,
 * every `Exit` and `Door` of it that leads outside opening onto the square,
 * the first of them its entrance; it goes on the square's tiles. With
 * `'square'` a copy goes on the frontage of a square, and with `'street'`,
 * the default, on the frontage of a street: one of its exit
 * candidates that is an `Exit` or a `Door`, the entrance, opens towards a
 * street, with `setback` tiles of open ground between, drawn for each copy.
 * A street is a `Road` tile that no step reserved, so not a square or an
 * opened gate. Every cell of the template but the `Unused` ones goes on a
 * free tile that no building took, and keeps a tile clear, diagonals
 * included, of every other building, of the town walls and their gates
 * (`townWall`), and of every road but on its front, at or past the street
 * it faces, so it never stands on a street nor beside one, but may take as
 * much of a block as it needs. No cell lies on a tile `inMargin`, by the
 * edge of the map, nor on one that `isShut`, in a block that takes no
 * buildings. Every other `Exit` and `Door` that leads
 * outside needs open ground or a road beyond it. The variant (`rotate`,
 * `mirror`) and the spot are picked at random among those that fit.
 *
 * A placed copy is stamped: `Floor` as `Tile.Floor`, `Wall` and
 * `OptionalExit` as `Tile.Wall`, `Door` as `Tile.Door`, `Exit` as
 * `Tile.Door` by the chance `doorChance` or else `Tile.Floor`. Every tile of
 * it is reserved `Solid`, and `taken` marks it with the building's index,
 * counting from `first`. Its doors are its `Exit` and `Door` cells that
 * lead outside, the entrance first; its `OptionalExit` cells that lead
 * outside are the doors `openYards` may open. A copy that finds no spot
 * throws a `TemplatePlacementError`, and one bigger than the map a
 * `permanent` one.
 */
export function layTemplateBuildings(
  state: MapState,
  random: Random,
  templates: readonly RoomTemplate[],
  doorChance: number,
  taken: Int32Array,
  townWall: Uint8Array,
  first: number,
  squares: readonly Area[] = [],
  inMargin: (x: number, y: number) => boolean = () => false,
  isShut: (x: number, y: number) => boolean = () => false,
): LaidBuilding[] {
  const { grid } = state;
  const { width, height } = grid;
  const laid: LaidBuilding[] = [];
  const inMap = (x: number, y: number) => grid.inBounds(x, y);
  const isOpen = (x: number, y: number) =>
    isFree(state, x, y) && taken[y * width + x] === -1 && !isShut(x, y);
  const squareAt = (x: number, y: number) =>
    squares.findIndex(
      (box) =>
        x >= box.x &&
        y >= box.y &&
        x < box.x + box.width &&
        y < box.y + box.height,
    );
  const isStreet = (x: number, y: number) =>
    inMap(x, y) &&
    grid.get(x, y) === Tile.Road &&
    state.reserved[y * width + x] === Reserve.None &&
    squareAt(x, y) === -1;
  // a tile of a square that no template stands on
  const isSquare = (x: number, y: number) =>
    inMap(x, y) &&
    squareAt(x, y) !== -1 &&
    grid.get(x, y) === Tile.Road &&
    taken[y * width + x] === -1;

  // the frontage of the streets or the squares: open tiles with one beyond
  // them, and the way from the tile to it
  const frontage = (
    faces: (x: number, y: number) => boolean,
  ): { x: number; y: number; direction: number }[] => {
    const found: { x: number; y: number; direction: number }[] = [];
    for (let y = 0; y < height; ++y) {
      for (let x = 0; x < width; ++x) {
        if (!isOpen(x, y)) {
          continue;
        }
        DIRECTIONS.forEach((step, direction) => {
          if (faces(x + step.x, y + step.y)) {
            found.push({ x, y, direction });
          }
        });
      }
    }
    return found;
  };

  /** Whether the copy fits at the spot, with `setback` tiles of open ground in front of its entrance, and what it faces beyond them. */
  const fits = (
    spot: Spot,
    setback: number,
    faces: (x: number, y: number) => boolean,
  ): boolean => {
    const { variant, x, y, entrance, direction } = spot;
    const out = DIRECTIONS[direction] as Point;
    if (
      x < 0 ||
      y < 0 ||
      x + variant.width > width ||
      y + variant.height > height
    ) {
      return false;
    }
    const inFootprint = (tx: number, ty: number) =>
      tx >= x &&
      ty >= y &&
      tx < x + variant.width &&
      ty < y + variant.height &&
      variant.cells[ty - y]?.[tx - x] !== TemplateCell.Unused;
    // the line of the street it faces, along the way out of its entrance
    const reach = (tx: number, ty: number) => tx * out.x + ty * out.y;
    const street = reach(entrance.x, entrance.y) + setback + 1;
    for (let k = 1; k <= setback; ++k) {
      const tx = entrance.x + out.x * k;
      const ty = entrance.y + out.y * k;
      if (!inMap(tx, ty) || !isOpen(tx, ty) || inFootprint(tx, ty)) {
        return false;
      }
    }
    if (
      !faces(
        entrance.x + out.x * (setback + 1),
        entrance.y + out.y * (setback + 1),
      )
    ) {
      return false;
    }
    for (let dy = 0; dy < variant.height; ++dy) {
      for (let dx = 0; dx < variant.width; ++dx) {
        if (variant.cells[dy]?.[dx] === TemplateCell.Unused) {
          continue;
        }
        const [tx, ty] = [x + dx, y + dy];
        if (!isOpen(tx, ty) || inMargin(tx, ty) || reach(tx, ty) >= street) {
          return false;
        }
        // the tiles round it
        for (let ny = ty - 1; ny <= ty + 1; ++ny) {
          for (let nx = tx - 1; nx <= tx + 1; ++nx) {
            if (!inMap(nx, ny) || inFootprint(nx, ny)) {
              continue;
            }
            const at = ny * width + nx;
            if (
              (taken[at] ?? -1) !== -1 ||
              townWall[at] !== TownWallTile.None ||
              (grid.get(nx, ny) === Tile.Road && reach(nx, ny) < street)
            ) {
              return false;
            }
          }
        }
      }
    }
    // every other exit and door that leads outside needs a way out
    return findTemplateExits(variant.cells).every((exit) => {
      const [tx, ty] = [x + exit.x, y + exit.y];
      if (
        exit.kind === TemplateCell.OptionalExit ||
        (tx === entrance.x && ty === entrance.y)
      ) {
        return true;
      }
      return exit.directions.some((d) => {
        const step = DIRECTIONS[d] as Point;
        const [ox, oy] = [tx + step.x, ty + step.y];
        return (
          inMap(ox, oy) && (isOpen(ox, oy) || grid.get(ox, oy) === Tile.Road)
        );
      });
    });
  };

  templates.forEach((template, index) => {
    const variants = createTemplateVariants(template);
    if (variants.every((v) => v.width > width || v.height > height)) {
      throw new TemplatePlacementError(
        index,
        template.name,
        `is bigger than the ${String(width)} by ${String(height)} map in every variant`,
        true,
      );
    }
    const copies = template.count
      ? randomInt(random, template.count.min, template.count.max)
      : 1;
    for (let copy = 0; copy < copies; ++copy) {
      const setback = template.setback
        ? randomInt(random, template.setback.min, template.setback.max)
        : 0;
      const placement = template.placement ?? 'street';
      const spot =
        placement === 'inSquare'
          ? findInSquare(variants)
          : findSpot(
              variants,
              setback,
              placement === 'square' ? isSquare : isStreet,
            );
      if (!spot) {
        const where =
          placement === 'inSquare'
            ? 'no spot inside a square that keeps a tile of the square all round it, which needs a square at least 2 tiles larger than the template each way'
            : `no spot on the frontage of ${placement === 'square' ? 'a square' : 'a street'}, with ${String(setback)} tiles of ground in front of its entrance`;
        throw new TemplatePlacementError(
          index,
          template.name,
          `${where}, for copy ${String(copy + 1)} of ${String(copies)}: change the settings, such as more streets, a larger square, fewer copies or a smaller setback`,
        );
      }
      laid.push(build(spot, index, template, first + laid.length));
    }
  });
  return laid;

  /** A spot for a copy, tried in a random order of the frontage, then of the variants and their entrances. */
  function findSpot(
    variants: readonly TemplateVariant[],
    setback: number,
    faces: (x: number, y: number) => boolean,
  ): Spot | undefined {
    for (const front of shuffle(random, frontage(faces))) {
      // the entrance stands `setback` tiles back from the street
      const out = DIRECTIONS[front.direction] as Point;
      const entrance = {
        x: front.x - out.x * setback,
        y: front.y - out.y * setback,
      };
      for (const variant of shuffle(random, variants)) {
        const doors = findTemplateExits(variant.cells).filter(
          (exit) =>
            exit.kind !== TemplateCell.OptionalExit &&
            exit.directions.includes(front.direction),
        );
        for (const door of shuffle(random, doors)) {
          const spot: Spot = {
            variant,
            x: entrance.x - door.x,
            y: entrance.y - door.y,
            entrance,
            direction: front.direction,
          };
          if (fits(spot, setback, faces)) {
            return spot;
          }
        }
      }
    }
    return undefined;
  }

  /**
   * A spot inside a square, at random: a square and a variant that leave a
   * tile of the square all round, and a place where every cell lies on a
   * tile of the square that no template took, a tile clear of every other
   * template, and every `Exit` and `Door` that leads outside opens onto the
   * square. The first of them is the entrance.
   */
  function findInSquare(
    variants: readonly TemplateVariant[],
  ): Spot | undefined {
    for (const square of shuffle(random, squares)) {
      for (const variant of shuffle(random, variants)) {
        const xs = square.width - variant.width - 2;
        const ys = square.height - variant.height - 2;
        if (xs < 0 || ys < 0) {
          continue;
        }
        const places = shuffle(
          random,
          Array.from({ length: (xs + 1) * (ys + 1) }, (_, i) => ({
            x: square.x + 1 + (i % (xs + 1)),
            y: square.y + 1 + Math.floor(i / (xs + 1)),
          })),
        );
        for (const { x, y } of places) {
          const spot = inSquareSpot(variant, x, y);
          if (spot) {
            return spot;
          }
        }
      }
    }
    return undefined;
  }

  /** The spot of a variant with its box's corner at `x`, `y` in a square, if it fits there. */
  function inSquareSpot(
    variant: TemplateVariant,
    x: number,
    y: number,
  ): Spot | undefined {
    const inFootprint = (tx: number, ty: number) =>
      tx >= x &&
      ty >= y &&
      tx < x + variant.width &&
      ty < y + variant.height &&
      variant.cells[ty - y]?.[tx - x] !== TemplateCell.Unused;
    for (let dy = 0; dy < variant.height; ++dy) {
      for (let dx = 0; dx < variant.width; ++dx) {
        if (variant.cells[dy]?.[dx] === TemplateCell.Unused) {
          continue;
        }
        if (inMargin(x + dx, y + dy)) {
          return undefined;
        }
        for (let ny = y + dy - 1; ny <= y + dy + 1; ++ny) {
          for (let nx = x + dx - 1; nx <= x + dx + 1; ++nx) {
            // its cells and the tiles round them, all of the square
            if (!isSquare(nx, ny)) {
              return undefined;
            }
          }
        }
      }
    }
    let entrance: { point: Point; direction: number } | undefined;
    for (const exit of findTemplateExits(variant.cells)) {
      if (exit.kind === TemplateCell.OptionalExit) {
        continue;
      }
      const point = { x: x + exit.x, y: y + exit.y };
      const direction = exit.directions.find((d) => {
        const step = DIRECTIONS[d] as Point;
        const [ox, oy] = [point.x + step.x, point.y + step.y];
        return isSquare(ox, oy) && !inFootprint(ox, oy);
      });
      if (direction === undefined) {
        return undefined;
      }
      entrance ??= { point, direction };
    }
    return entrance
      ? {
          variant,
          x,
          y,
          entrance: entrance.point,
          direction: entrance.direction,
        }
      : undefined;
  }

  /** Stamps a copy, takes and reserves its tiles, and describes it. */
  function build(
    spot: Spot,
    index: number,
    template: RoomTemplate,
    id: number,
  ): LaidBuilding {
    const { variant, x, y, entrance } = spot;
    const cellDoors: { x: number; y: number; door: boolean }[] = [];
    variant.cells.forEach((row, dy) => {
      row.forEach((cell, dx) => {
        if (cell === TemplateCell.Unused) {
          return;
        }
        const [tx, ty] = [x + dx, y + dy];
        let tile: Tile = Tile.Wall;
        if (cell === TemplateCell.Floor) {
          tile = Tile.Floor;
        } else if (cell === TemplateCell.Door) {
          tile = Tile.Door;
          cellDoors.push({ x: tx, y: ty, door: true });
        } else if (cell === TemplateCell.Exit) {
          const door = random() < doorChance;
          tile = door ? Tile.Door : Tile.Floor;
          cellDoors.push({ x: tx, y: ty, door });
        } else if (cell === TemplateCell.OptionalExit) {
          // a door only if the yard rule opens it
          cellDoors.push({ x: tx, y: ty, door: true });
        }
        stampTile(state, tx, ty, tile);
        reserveTile(state, tx, ty, Reserve.Solid);
        taken[ty * width + tx] = id;
      });
    });
    const exits = findTemplateExits(variant.cells);
    const doors: Point[] = [
      entrance,
      ...exits
        .filter(
          (exit) =>
            exit.kind !== TemplateCell.OptionalExit &&
            !(x + exit.x === entrance.x && y + exit.y === entrance.y),
        )
        .map((exit) => ({ x: x + exit.x, y: y + exit.y })),
    ];
    const yardDoors = exits
      .filter((exit) => exit.kind === TemplateCell.OptionalExit)
      .flatMap((exit) =>
        exit.directions.map((d) => {
          const step = DIRECTIONS[d] as Point;
          const wall = { x: x + exit.x, y: y + exit.y };
          return { wall, outside: { x: wall.x + step.x, y: wall.y + step.y } };
        }),
      );
    const box: Area = { x, y, width: variant.width, height: variant.height };
    return {
      footprint: box,
      rooms: [box],
      openings: [],
      doors,
      front: SIDES[spot.direction] as BuildingSide,
      template: {
        index,
        ...(template.name !== undefined && { name: template.name }),
        rotation: variant.rotation,
        mirrored: variant.mirrored,
        cells: variant.cells,
        cellDoors,
        yardDoors,
      },
    };
  }
}
