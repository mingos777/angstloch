import { assertFraction } from '../core/assert-fraction';
import { assertRange } from '../core/assert-range';
import { assertWholeNumber } from '../core/assert-whole-number';
import type { LayStreetsOptions } from './lay-streets-options';
import type { TownSide } from '../rooms/town-side';

const SIDES: readonly TownSide[] = ['top', 'right', 'bottom', 'left'];

/** Throws a `RangeError` unless the options of `layStreets` are valid. The `area` is checked against the map later (see `assertAreaSpec`). */
export function assertLayStreetsOptions(options: LayStreetsOptions): void {
  if (options.openSides) {
    for (const side of options.openSides) {
      if (!SIDES.includes(side)) {
        throw new RangeError(
          `openSides must hold only ${SIDES.join(', ')}, got ${side}`,
        );
      }
    }
    if (new Set(options.openSides).size !== options.openSides.length) {
      throw new RangeError(
        `openSides must not name a side twice, got ${options.openSides.join(', ')}`,
      );
    }
  }
  for (const [name, range] of [
    ['mainWidth', options.mainWidth],
    ['laneWidth', options.laneWidth],
    ['blockDepth', options.blockDepth],
  ] as const) {
    if (range) {
      assertRange(name, range, 1);
    }
  }
  if (options.blockLength !== undefined) {
    assertWholeNumber('blockLength', options.blockLength, 1);
  }
  if (options.irregularity !== undefined) {
    assertFraction('irregularity', options.irregularity);
  }
  if (options.count) {
    assertRange('count', options.count, 0);
  }
}
