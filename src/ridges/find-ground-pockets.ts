import type { GroundPocket } from './ground-pocket';
import { labelGround } from './label-ground';

/**
 * The pockets of the ground that the rock cuts apart: for every piece of the
 * ground before the rock (`before`, from `labelGround`) that the rock splits,
 * the pieces of it the rock leaves open, joined along edges. A piece that
 * stays whole has none.
 */
export function findGroundPockets(
  before: Int32Array,
  ground: Uint8Array,
  rock: Uint8Array,
  width: number,
  height: number,
): GroundPocket[] {
  const open = ground.map((byte, at) => (byte && !rock[at] ? 1 : 0));
  const after = labelGround(open, width, height);
  const byLabel = new Map<number, GroundPocket>();
  for (let at = 0; at < after.length; ++at) {
    const label = after[at] ?? 0;
    if (label === 0) {
      continue;
    }
    let pocket = byLabel.get(label);
    if (!pocket) {
      pocket = { piece: before[at] ?? 0, tiles: [], largest: false };
      byLabel.set(label, pocket);
    }
    pocket.tiles.push(at);
  }
  const byPiece = new Map<number, GroundPocket[]>();
  for (const pocket of byLabel.values()) {
    const pockets = byPiece.get(pocket.piece);
    if (pockets) {
      pockets.push(pocket);
    } else {
      byPiece.set(pocket.piece, [pocket]);
    }
  }
  const split: GroundPocket[] = [];
  for (const pockets of byPiece.values()) {
    if (pockets.length < 2) {
      continue;
    }
    const largest = pockets.reduce((best, pocket) =>
      pocket.tiles.length > best.tiles.length ? pocket : best,
    );
    largest.largest = true;
    split.push(...pockets);
  }
  return split;
}
