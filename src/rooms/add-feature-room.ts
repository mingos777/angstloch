import type { Area } from '../core/area';
import { boundsOf } from '../core/bounds-of';
import type { Point } from '../core/point';
import type { FeatureRooms } from './feature-rooms';
import type { RoomKind } from './room-kind';
import { TemplateCell } from './templates/template-cell';

/**
 * Appends a hall, a cavern, a part of a sewer or a square to the rooms of
 * `into`, with the next id, in the group `group` (none when it is
 * `undefined`): its box
 * is `box`, which must hold every tile, or else the smallest rectangle that
 * holds its floor `tiles` (there must be at least one), and its shape is that
 * floor, every other cell of the box `Unused`, with no exits, so it blocks
 * nothing.
 */
export function addFeatureRoom(
  into: FeatureRooms,
  kind: Extract<
    RoomKind,
    | 'pillarHall'
    | 'cavern'
    | 'sewerChamber'
    | 'sewerTunnel'
    | 'cistern'
    | 'square'
  >,
  group: number | undefined,
  tiles: readonly Point[],
  box: Area = boundsOf(tiles),
): void {
  const { x, y, width, height } = box;
  const cells = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => TemplateCell.Unused),
  );
  for (const tile of tiles) {
    (cells[tile.y - y] as TemplateCell[])[tile.x - x] = TemplateCell.Floor;
  }
  into.rooms.push({
    id: into.rooms.length,
    kind,
    x,
    y,
    width,
    height,
    exits: [],
    exitCount: 0,
    doorCount: 0,
    ...(group !== undefined && { group }),
  });
  into.roomShapes.push({
    x,
    y,
    width,
    height,
    cells,
    exits: [],
    rotation: 0,
    mirrored: false,
    doors: [],
  });
}
