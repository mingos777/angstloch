import type { Point } from '../core/point';
import type { CutEnds } from '../roads/cut-ends';
import type { StreamTerrain } from './stream-terrain';

/** The smallest piece of land, in tiles, that a road is taken across the water to end on. */
const MIN_PIECE = 20;

/**
 * Takes the ends of a road that were cut, at the sea say, back to its last
 * tile clear of `verge`, so that the road does not run on over the water of a
 * stream or along it to where it was cut. It ends on a piece of land of some
 * size when it passes one, and never on the border of the map, where the end
 * would count as an exit. An end with no such tile stays where it is, and
 * no end is taken back beyond the tile where the road is attached to another.
 */
export function trimCutEnds(
  terrain: StreamTerrain,
  points: Point[],
  verge: Uint8Array,
  cut: CutEnds,
): Point[] {
  const { mapWidth, mapHeight, pieces, sizes } = terrain;
  const isClear = ({ x, y }: Point) =>
    verge[y * mapWidth + x] !== 1 &&
    x > 0 &&
    y > 0 &&
    x < mapWidth - 1 &&
    y < mapHeight - 1;
  const isRoomy = ({ x, y }: Point) =>
    (sizes[pieces[y * mapWidth + x] ?? -1] ?? 0) >= MIN_PIECE;
  /** The road without what lies before the first tile it may start at. */
  const trimStart = (tiles: Point[]) => {
    const roomy = tiles.findIndex((tile) => isClear(tile) && isRoomy(tile));
    const joint = tiles.findIndex(
      ({ x, y }) => x === cut.attached?.x && y === cut.attached.y,
    );
    const at = Math.max(0, roomy === -1 ? tiles.findIndex(isClear) : roomy);
    return tiles.slice(joint === -1 ? at : Math.min(at, joint));
  };
  const trimmed = cut.start ? trimStart(points) : points;
  return cut.end ? trimStart([...trimmed].reverse()).reverse() : trimmed;
}
