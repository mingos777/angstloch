import type { RoomTemplate } from '../rooms/templates/room-template';
import { assertTownTemplate } from '../town/assert-town-template';

/** Throws a `RangeError` naming the template unless it can stand along a path of a graveyard: what a town asks of one (see `assertTownTemplate`), and no `placement` but `'street'`. */
export function assertPathTemplate(
  template: RoomTemplate,
  index: number,
): void {
  assertTownTemplate(template, index);
  if (template.placement !== undefined && template.placement !== 'street') {
    const label =
      template.name === undefined
        ? `Template #${String(index)}`
        : `Template "${template.name}" (#${String(index)})`;
    throw new RangeError(
      `${label}: placement must be street in a graveyard, where templates stand along the paths, got ${template.placement}`,
    );
  }
}
