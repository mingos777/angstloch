import type { Street } from '../rooms/street';
import type { AvenueRows, AvenueSpot } from './avenue-rows';

/** The spots along a straight street: the rows of tiles `offset` tiles out from its edges, where 0 is its own outer tiles and 1 the tiles right beside it. */
export function findStreetAvenue(street: Street, offset: number): AvenueRows {
  const { x, y, width, height } = street.area;
  const horizontal = street.orientation === 'horizontal';
  const length = horizontal ? width : height;
  const row = (line: number): AvenueSpot[] =>
    Array.from({ length }, (_, along) =>
      horizontal
        ? { x: x + along, y: line, along }
        : { x: line, y: y + along, along },
    );
  const [first, across] = horizontal ? [y, height] : [x, width];
  return {
    length,
    sides: [row(first - offset), row(first + across - 1 + offset)],
  };
}
