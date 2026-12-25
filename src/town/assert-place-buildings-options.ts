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
    ['fill', options.fill],
    ['joined', options.joined],
    ['setbackChance', options.setbackChance],
    ['backDoors', options.backDoors],
    ['hedged', options.hedged],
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
  if (
    options.along !== undefined &&
    !['roads', 'squares'].includes(options.along)
  ) {
    throw new RangeError(
      `along must be one of roads, squares, got ${options.along}`,
    );
  }
  if (
    options.margin !== undefined &&
    !(Number.isInteger(options.margin) && options.margin >= 0)
  ) {
    throw new RangeError(
      `margin must be a whole number of at least 0, got ${String(options.margin)}`,
    );
  }
  if (options.roomSize) {
    assertRange('roomSize', options.roomSize, 1);
  }
  options.templates?.forEach((template, index) => {
    assertTownTemplate(template, index);
  });
  if (options.area?.plots) {
    throw new RangeError(
      'area.plots cannot be used with placeBuildings, which builds along the roads inside its area: a plot is free ground and holds none',
    );
  }
  if (options.count) {
    assertRange('count', options.count, 0);
  }
}
