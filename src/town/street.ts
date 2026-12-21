import type { Area } from '../core/area';

/** A straight stretch of street, as `layStreets` laid it. */
export interface Street {
  /** `'main'` for a main street, `'lane'` for a lane that cuts a block. */
  rank: 'main' | 'lane';
  /** Which way it runs. */
  orientation: 'horizontal' | 'vertical';
  /** Its width in tiles, across the way it runs. */
  width: number;
  /** The rectangle of tiles it covers, in the coordinates of the map. */
  area: Area;
}
