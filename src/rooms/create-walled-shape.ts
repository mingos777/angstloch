import type { Area } from '../core/area';
import type { Point } from '../core/point';
import type { RoomShape } from './room-shape';
import { findTemplateExits } from './templates/find-template-exits';
import { TemplateCell } from './templates/template-cell';

/** The shape of a room with doors in its walls: its floor inside a ring of wall, with its doors in the ring (a `Door` cell, or an `Exit` for an opening with `door: false`), and maybe another tile of the ring as a potential exit (`entrance`), such as the entrance of a cell block for a guard room it is entered through. */
export function createWalledShape(
  floor: Area,
  doors: readonly (Point & { door?: boolean })[],
  entrance?: Point,
): RoomShape {
  const [x, y] = [floor.x - 1, floor.y - 1];
  const cells = Array.from({ length: floor.height + 2 }, (_, dy) =>
    Array.from({ length: floor.width + 2 }, (__, dx): TemplateCell => {
      const door = doors.find((at) => x + dx === at.x && y + dy === at.y);
      if (door) {
        return door.door === false ? TemplateCell.Exit : TemplateCell.Door;
      }
      if (x + dx === entrance?.x && y + dy === entrance.y) {
        return TemplateCell.OptionalExit;
      }
      const inside =
        dx > 0 && dy > 0 && dx <= floor.width && dy <= floor.height;
      return inside ? TemplateCell.Floor : TemplateCell.Wall;
    }),
  );
  return {
    x,
    y,
    width: floor.width + 2,
    height: floor.height + 2,
    cells,
    exits: findTemplateExits(cells),
    rotation: 0,
    mirrored: false,
    doors: doors.map(({ x: dx, y: dy, door }) => ({
      x: dx,
      y: dy,
      door: door !== false,
    })),
  };
}
