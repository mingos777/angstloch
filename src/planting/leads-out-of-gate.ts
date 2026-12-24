import type { Street } from '../rooms/street';
import type { TownGate } from '../rooms/town-gate';

/** Whether a street starts at the outer face of a gate, as the one `layStreets` lays on through it does: such a street runs outside the wall. */
export function leadsOutOfGate(
  { area: street }: Street,
  { side, area: gate }: TownGate,
): boolean {
  const beside =
    side === 'top' || side === 'bottom'
      ? street.x < gate.x + gate.width && gate.x < street.x + street.width
      : street.y < gate.y + gate.height && gate.y < street.y + street.height;
  const touches = {
    top: street.y + street.height === gate.y,
    right: street.x === gate.x + gate.width,
    bottom: street.y === gate.y + gate.height,
    left: street.x + street.width === gate.x,
  };
  return beside && touches[side];
}
