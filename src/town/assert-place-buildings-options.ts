import { assertFraction } from '../core/assert-fraction';
import { assertRange } from '../core/assert-range';
import type { PlaceBuildingsOptions } from './place-buildings-options';
import { assertTownTemplate } from './assert-town-template';

/** Throws a `RangeError` unless the options of `placeBuildings` are valid. The `area` is checked against the map later (see `assertAreaSpec`). */
export function assertPlaceBuildingsOptions(
  options: PlaceBuildingsOptions,
): void {
  for (const [name, range] of [
    ['frontage', options.frontage],
    ['depth', options.depth],
  ] as const) {
    if (range) {
      assertRange(name, range, 3);
    }
  }
  for (const [name, value] of [
    ['joined', options.joined],
    ['setbackChance', options.setbackChance],
    ['backDoors', options.backDoors],
    ['doorChance', options.doorChance],
  ] as const) {
    if (value !== undefined) {
      assertFraction(name, value);
    }
  }
  if (
    options.walls !== undefined &&
    !['gap', 'merge'].includes(options.walls)
  ) {
    throw new RangeError(
      `walls must be one of gap, merge, got ${options.walls}`,
    );
  }
  if (options.roomSize) {
    assertRange('roomSize', options.roomSize, 1);
  }
  options.templates?.forEach((template, index) => {
    assertTownTemplate(template, index);
  });
  if (options.count) {
    assertRange('count', options.count, 0);
  }
}
