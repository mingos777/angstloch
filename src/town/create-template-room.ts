import type { Point } from '../core/point';
import type { Exit } from '../rooms/exit';
import type { Room } from '../rooms/room';
import type { RoomKind } from '../rooms/room-kind';
import type { RoomShape } from '../rooms/room-shape';
import { findTemplateExits } from '../rooms/templates/find-template-exits';
import type { LaidBuilding } from './lay-buildings';

/**
 * Describes a building made from a template as one room, the box of the
 * template, walls included, with the template's fields, its shape as placed,
 * and an exit for each outer door, the front door first, a door or a plain
 * opening as it was drawn. `id` is the room's, and `firstExit` the index its
 * first exit will have.
 */
export function createTemplateRoom(
  building: LaidBuilding,
  template: NonNullable<LaidBuilding['template']>,
  kind: RoomKind,
  id: number,
  firstExit: number,
): { room: Room; shape: RoomShape; exits: Exit[] } {
  const box = building.footprint;
  const doorAt = ({ x, y }: Point) =>
    template.cellDoors.find((cell) => cell.x === x && cell.y === y)?.door ??
    true;
  const exits = building.doors.map((position) => ({
    position,
    rooms: [id],
    door: doorAt(position),
  }));
  return {
    room: {
      id,
      kind,
      ...box,
      exits: exits.map((_, index) => firstExit + index),
      exitCount: exits.length,
      doorCount: exits.filter(({ door }) => door).length,
      template: template.index,
      ...(template.name !== undefined && { templateName: template.name }),
      rotation: template.rotation,
      mirrored: template.mirrored,
    },
    shape: {
      ...box,
      cells: template.cells,
      exits: findTemplateExits(template.cells),
      rotation: template.rotation,
      mirrored: template.mirrored,
      doors: template.cellDoors,
    },
    exits,
  };
}
