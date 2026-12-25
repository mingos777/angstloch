import type { Random } from '../core/random';
import { TemplateCell } from '../rooms/templates/template-cell';
import type { TemplateVariant } from '../rooms/templates/template-variant';

/** How fast the chance of a spot falls with its distance to the terrain at an affinity of 0.5: by a factor of e for every so many tiles. */
const REACH = 1;

export interface TerrainSpotSpec {
  variants: readonly TemplateVariant[];
  width: number;
  height: number;
  /** How far each tile is from the terrain, row by row. */
  distances: Float32Array;
  /** How strongly the template is drawn to the terrain, above 0 and up to 1. */
  affinity: number;
  /** Whether a variant may stand with the corner of its box at a spot. */
  fits: (variant: TemplateVariant, x: number, y: number) => boolean;
}

/**
 * Picks a spot for a template that is drawn to a terrain, out of all the spots
 * where one of its variants fits. A spot is as far from the terrain as the cells
 * of the template are on average, `Unused` ones left out, so 0 has every cell on
 * it. With an `affinity` of 1 it is one of the nearest spots there are, and
 * below that the chance of a spot falls with its distance, slower as the affinity
 * goes to 0, where every spot would be as likely. Returns `undefined` when the
 * template fits nowhere.
 */
export function pickTerrainSpot(
  spec: TerrainSpotSpec,
  random: Random,
): { variant: TemplateVariant; x: number; y: number } | undefined {
  const { variants, width, height, distances, affinity, fits } = spec;
  const spots: {
    variant: TemplateVariant;
    x: number;
    y: number;
    away: number;
  }[] = [];
  let nearest = Infinity;
  for (const variant of variants) {
    const cells = variant.cells.flatMap((row, dy) =>
      row.flatMap((cell, dx) =>
        cell === TemplateCell.Unused ? [] : [dy * width + dx],
      ),
    );
    for (let y = 0; y + variant.height <= height; ++y) {
      for (let x = 0; x + variant.width <= width; ++x) {
        if (fits(variant, x, y)) {
          const corner = y * width + x;
          const total = cells.reduce(
            (sum, cell) => sum + (distances[corner + cell] ?? 0),
            0,
          );
          const away = total / Math.max(1, cells.length);
          nearest = Math.min(nearest, away);
          spots.push({ variant, x, y, away });
        }
      }
    }
  }

  const pull = affinity / (1 - affinity) / REACH;
  const weights = spots.map(({ away }) =>
    affinity === 1
      ? Number(away === nearest)
      : // measured from the nearest, so that they never all come to 0
        Math.exp(-pull * (away - nearest)),
  );
  let left = random() * weights.reduce((sum, weight) => sum + weight, 0);
  let picked: (typeof spots)[number] | undefined;
  for (const [at, weight] of weights.entries()) {
    // the last one with a weight stays picked when rounding leaves a rest
    if (weight > 0) {
      picked = spots[at];
      left -= weight;
      if (left < 0) {
        break;
      }
    }
  }
  return picked;
}
