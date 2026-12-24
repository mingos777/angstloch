import type { Random } from '../core/random';
import type { MapState } from '../pipeline/map-state';
import type { RoomTemplate } from '../rooms/templates/room-template';
import { createTemplateRoom } from '../town/create-template-room';
import { layPathBuildings } from './lay-path-buildings';
import type { PathGroundRules } from './lay-path-buildings';
import type { PlacedRooms } from './placed-rooms';

/** Places the templates of a graveyard step along the paths (see `layPathBuildings`), each a room of kind `'room'`, appended to `placed`. */
export function layPathTemplates(
  state: MapState,
  random: Random,
  templates: readonly RoomTemplate[],
  doorChance: number,
  rules: PathGroundRules,
  placed: PlacedRooms,
): void {
  for (const building of layPathBuildings(
    state,
    random,
    templates,
    doorChance,
    rules,
  )) {
    if (building.template) {
      const { room, shape, exits } = createTemplateRoom(
        building,
        building.template,
        'room',
        placed.rooms.length,
        placed.roomExits.length,
      );
      placed.rooms.push(room);
      placed.roomShapes.push(shape);
      placed.roomExits.push(...exits);
    }
  }
}
