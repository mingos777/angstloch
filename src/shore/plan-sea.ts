import { keepLargestPiece } from './keep-largest-piece';

/** The farthest in tiles that a waterline with a windiness of 1 strays from its straight line. */
const MAX_OFFSET = 12;

export interface SeaPlan {
  mapWidth: number;
  mapHeight: number;
  /** The way to the sea in radians, clockwise from east. */
  angle: number;
  /** How far the sea reaches into the map, as a fraction of the way across. */
  reach: number;
  windiness: number;
  /** The bends of the waterline, from -1 to 1, by the position along the coast in tiles, 0 at the middle of the map. */
  bend: (along: number) => number;
}

/**
 * Decides which tiles are sea: those past a waterline that runs across the way
 * to the sea and is pushed to and fro by `bend`. Returns a byte per tile, 1
 * for the sea. The sea is one piece and so is the land, joined along edges: a
 * smaller piece that the bends cut off becomes part of the other. Both are
 * there whatever the bends, unless the map is less than two tiles across.
 */
export function planSea(plan: SeaPlan): Uint8Array {
  const { mapWidth, mapHeight, angle, reach, windiness, bend } = plan;
  const seawardX = Math.cos(angle);
  const seawardY = Math.sin(angle);
  // how far the map stretches the way of the sea
  const across = Math.abs(seawardX) * mapWidth + Math.abs(seawardY) * mapHeight;
  const depth = Math.min(Math.max(reach * across, 1), across - 1);
  // a tile's worth of sea and of land stays, however far the bends stray, and
  // on a map one tile wide there are no bends, since its coast of a single tile
  // could not tell which side the sea is on
  const offset =
    Math.min(mapWidth, mapHeight) < 2
      ? 0
      : windiness *
        Math.max(0, Math.min(MAX_OFFSET, depth - 1, across - depth - 1));

  const sea = new Uint8Array(mapWidth * mapHeight);
  for (let at = 0; at < sea.length; ++at) {
    const x = (at % mapWidth) + 0.5 - mapWidth / 2;
    const y = Math.floor(at / mapWidth) + 0.5 - mapHeight / 2;
    const seaward = x * seawardX + y * seawardY;
    const along = y * seawardX - x * seawardY;
    sea[at] = seaward > across / 2 - depth + offset * bend(along) ? 1 : 0;
  }
  keepLargestPiece(sea, mapWidth, mapHeight, 1);
  keepLargestPiece(sea, mapWidth, mapHeight, 0);
  return sea;
}
