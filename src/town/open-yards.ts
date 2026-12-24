import { pickRandom } from '../core/pick-random';
import type { Point } from '../core/point';
import type { Random } from '../core/random';
import { Tile } from '../core/tile';
import { labelPieces } from '../pipeline/label-pieces';
import type { MapState } from '../pipeline/map-state';
import { Reserve } from '../pipeline/reserve';
import { stampTile } from '../pipeline/stamp-tile';
import type { BuildingSide } from '../rooms/building-side';
import type { LaidBuilding } from './lay-buildings';
import { TownWallTile } from './town-wall-tile';
import { createEdgeDistance } from './create-edge-distance';

/** The step out of a building through each of its sides. */
const OUT: Record<BuildingSide, Point> = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

const BACK: Record<BuildingSide, BuildingSide> = {
  top: 'bottom',
  right: 'left',
  bottom: 'top',
  left: 'right',
};

/** A wall of a building that may become a door: the building, the wall tile and the open tile outside it. */
interface Candidate {
  building: number;
  wall: Point;
  outside: Point;
  /** Whether it is in the back wall. */
  back: boolean;
}

/**
 * Gives the buildings doors into their yards (a building made from a
 * template only through its `OptionalExit` cells that lead outside, every one
 * of them a back door), changing the map and the
 * buildings' `doors` in place. First every building gets a back door by the
 * chance `backDoors`, in its back wall, but at the corners, onto open ground.
 * Then every piece of open ground that no road reaches any more, such as a
 * yard closed in by a row of joined buildings, gets a door from a building
 * whose floor a road does reach, in the back wall where one fits, so that
 * every piece the buildings cut off is reached again. A piece that touches no
 * wall of a building but at its corners stays as it is. A town wall that a
 * building merged into (`townWall`) never gets a door, since what lies
 * beyond it is outside the town. Ground is joined
 * along edges, and anything but `Wall` counts as open (see `labelPieces`),
 * but hedges and the town walls, whatever tile they are made of, with the gates that
 * are still shut, and the tiles on the edge of the map (`edgeDistance` 0, in the coordinates
 * of the area), which are taken as not walkable unless they are `Road`: no
 * door opens onto one, and a piece made of them alone is no yard.
 */
export function openYards(
  state: MapState,
  random: Random,
  buildings: readonly LaidBuilding[],
  backDoors: number,
  townWall: Uint8Array = new Uint8Array(state.grid.width * state.grid.height),
  edgeDistance = createEdgeDistance(
    { x: 0, y: 0, width: state.grid.width, height: state.grid.height },
    state.grid.width,
    state.grid.height,
  ),
): void {
  const { grid } = state;
  const { width } = grid;
  /** Whether nobody walks there: a wall, a hedge or a town wall of any tile, or a gate in one that is still shut. */
  const isShut = (x: number, y: number) => {
    const at = y * width + x;
    return (
      grid.get(x, y) === Tile.Wall ||
      townWall[at] === TownWallTile.Wall ||
      townWall[at] === TownWallTile.Hedge ||
      (townWall[at] === TownWallTile.Gate &&
        state.reserved[at] === Reserve.Openable)
    );
  };
  /** Whether a door may open onto the tile: open ground in the map, off its edge. */
  const opensOnto = ({ x, y }: Point) =>
    grid.inBounds(x, y) && !isShut(x, y) && edgeDistance(x, y) > 0;

  const openDoor = (candidate: Candidate) => {
    stampTile(state, candidate.wall.x, candidate.wall.y, Tile.Door);
    buildings[candidate.building]?.doors.push(candidate.wall);
  };

  /** The walls of the buildings, but at their corners and where an inner wall meets them, with the floor of a room on one side (not an opening of an inner wall) and open ground on the other. */
  const candidates = (): Candidate[] =>
    buildings.flatMap((building, index) => {
      const { footprint, front } = building;
      // a template opens only its optional exits, all of them back doors
      if (building.template) {
        return building.template.yardDoors
          .filter(
            ({ wall, outside }) =>
              grid.get(wall.x, wall.y) === Tile.Wall && opensOnto(outside),
          )
          .map(({ wall, outside }) => ({
            building: index,
            wall,
            outside,
            back: true,
          }));
      }
      const right = footprint.x + footprint.width - 1;
      const bottom = footprint.y + footprint.height - 1;
      const found: Candidate[] = [];
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        const out = OUT[side];
        const horizontal = out.y !== 0;
        const line =
          side === 'top'
            ? footprint.y
            : side === 'bottom'
              ? bottom
              : side === 'left'
                ? footprint.x
                : right;
        const [from, to] = horizontal
          ? [footprint.x + 1, right - 1]
          : [footprint.y + 1, bottom - 1];
        for (let along = from; along <= to; ++along) {
          const wall = horizontal
            ? { x: along, y: line }
            : { x: line, y: along };
          const outside = { x: wall.x + out.x, y: wall.y + out.y };
          const inner = { x: wall.x - out.x, y: wall.y - out.y };
          if (
            grid.get(wall.x, wall.y) === Tile.Wall &&
            townWall[wall.y * grid.width + wall.x] === TownWallTile.None &&
            grid.get(inner.x, inner.y) === Tile.Floor &&
            !building.openings.some(
              ({ position }) =>
                position.x === inner.x && position.y === inner.y,
            ) &&
            opensOnto(outside)
          ) {
            found.push({
              building: index,
              wall,
              outside,
              back: side === BACK[front],
            });
          }
        }
      }
      return found;
    });

  // back doors by chance
  const all = candidates();
  buildings.forEach((_, index) => {
    const backs = all.filter(
      (candidate) => candidate.building === index && candidate.back,
    );
    if (backs.length > 0 && random() < backDoors) {
      openDoor(pickRandom(random, backs));
    }
  });

  // then every piece of ground the buildings cut off from the roads
  for (;;) {
    // the town walls are not walked, nor the edge of the map, but on a road
    const walked = grid.clone();
    for (let at = 0; at < width * grid.height; ++at) {
      const [x, y] = [at % width, Math.floor(at / width)];
      if (
        isShut(x, y) ||
        (edgeDistance(x, y) === 0 && grid.get(x, y) !== Tile.Road)
      ) {
        walked.set(x, y, Tile.Wall);
      }
    }
    const piece = labelPieces(walked);
    const reached = new Set<number>();
    for (let at = 0; at < piece.length; ++at) {
      if (grid.get(at % width, Math.floor(at / width)) === Tile.Road) {
        reached.add(piece[at] ?? -1);
      }
    }
    const pieceOf = ({ x, y }: Point) => piece[y * width + x] ?? 0;
    // the floor of a building is the tile inside its wall
    const inside = ({ wall, outside }: Candidate): Point => ({
      x: 2 * wall.x - outside.x,
      y: 2 * wall.y - outside.y,
    });
    const byPiece = new Map<number, Candidate[]>();
    for (const candidate of candidates()) {
      const cut = pieceOf(candidate.outside);
      if (!reached.has(cut) && reached.has(pieceOf(inside(candidate)))) {
        byPiece.set(cut, [...(byPiece.get(cut) ?? []), candidate]);
      }
    }
    if (byPiece.size === 0) {
      return;
    }
    for (const found of byPiece.values()) {
      const backs = found.filter(({ back }) => back);
      openDoor(pickRandom(random, backs.length > 0 ? backs : found));
    }
  }
}
