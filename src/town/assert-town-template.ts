import { assertRange } from '../core/assert-range';
import { findTemplateExits } from '../rooms/templates/find-template-exits';
import type { RoomTemplate } from '../rooms/templates/room-template';
import { TemplateCell } from '../rooms/templates/template-cell';
import { validateTemplate } from '../rooms/templates/validate-template';

const PLACEMENTS: readonly string[] = ['street', 'square', 'inSquare'];

/** The fields of the other steps, which a town rejects. */
const FOREIGN = [
  'positions',
  'areas',
  'positionAccuracy',
  'clearing',
  'chance',
  'margin',
  'buildOn',
  'terrain',
  'affinity',
] as const;

/**
 * Throws a `RangeError` naming the template unless it can be a building of a
 * town: a valid template (see `validateTemplate`) with an entrance, an
 * `Exit` or a `Door` that leads outside, a known `placement` and a `setback`
 * of whole numbers of at least 0, which a template in a square has not, and none of the fields of the dungeons and
 * the forest.
 */
export function assertTownTemplate(
  template: RoomTemplate,
  index: number,
): void {
  validateTemplate(template, index);
  const label =
    template.name === undefined
      ? `Template #${String(index)}`
      : `Template "${template.name}" (#${String(index)})`;
  for (const field of FOREIGN) {
    if (template[field] !== undefined) {
      throw new RangeError(
        `${label}: ${field} is not supported along streets and paths, where the step finds the spot`,
      );
    }
  }
  if (
    template.placement !== undefined &&
    !PLACEMENTS.includes(template.placement)
  ) {
    throw new RangeError(
      `${label}: placement must be one of ${PLACEMENTS.join(', ')}, got ${template.placement}`,
    );
  }
  if (template.setback) {
    assertRange(`${label}: setback`, template.setback, 0);
    if (template.placement === 'inSquare') {
      throw new RangeError(
        `${label}: setback means nothing for a template in a square, which stands on the square itself`,
      );
    }
  }
  const entrances = findTemplateExits(template.cells).filter(
    ({ kind }) => kind !== TemplateCell.OptionalExit,
  );
  if (entrances.length === 0) {
    throw new RangeError(
      `${label}: needs an entrance, an exit or a door that leads outside, to face the street`,
    );
  }
}
