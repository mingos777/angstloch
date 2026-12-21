import type { TileValue } from '../core/tile-value';
import type { NoiseFunction } from '../noise/noise-function';
import { isFree } from '../pipeline/is-free';
import type { MapState } from '../pipeline/map-state';
import { stampTile } from '../pipeline/stamp-tile';
import { Tile } from '../core/tile';
import { clearDiagonals } from './clear-diagonals';
import { closeDiagonals } from './close-diagonals';
import { fillGroundHoles } from './fill-ground-holes';
import { findGroundPockets } from './find-ground-pockets';
import { joinCutOffGround } from './join-cut-off-ground';
import { labelGround } from './label-ground';

/** The resolved options of `buildRidges`. */
export interface RidgeRules {
  /** The ridge noise, in tile positions. Ridges run where it crosses 0. */
  noise: NoiseFunction;
  /** The noise that breaks the gaps, in tile positions. */
  gapNoise: NoiseFunction;
  thickness: number;
  gaps: number;
  minLength: number;
  clearance: number;
  tile: TileValue;
}

/**
 * Lays the rock of the ridges: tiles where the ridge noise is near 0, on free
 * ground at least `clearance` tiles from any tile that is not free, less the
 * share `gaps` of them where the gap noise is lowest, less the pieces of fewer
 * than `minLength` tiles (touching diagonally counts as one piece). The rock
 * never splits a piece of the ground, joined along edges, that was whole
 * before it (walls, stone, rock and deep water are no ground): a hole of fewer than
 * `minLength` tiles that could all hold rock is filled, and any other pocket
 * is joined to the rest through the fewest rock tiles. Rock never touches
 * rock, nor a wall that was there, only at a corner: before the joining such a
 * place is closed with rock, and after it, where a cut left one, opened. The
 * code under `layRidges`.
 */
export function buildRidges(state: MapState, rules: RidgeRules): void {
  const { grid } = state;
  const { width, height } = grid;
  const blocked = clearanceMask(state, rules.clearance);
  // how far each tile lies from the crest, in noise: 0 on it
  const level = new Float32Array(width * height);
  const ridge: number[] = [];
  for (let y = 0; y < height; ++y) {
    for (let x = 0; x < width; ++x) {
      const at = y * width + x;
      level[at] = Math.abs(rules.noise(x + 0.5, y + 0.5));
      if (!blocked[at] && (level[at] ?? 1) < rules.thickness) {
        ridge.push(at);
      }
    }
  }
  const rock = new Uint8Array(width * height);
  for (const at of keepUnbroken(ridge, rules, width)) {
    rock[at] = 1;
  }
  dropSpecks(rock, rules.minLength, width, height);
  // the ground a walker could cross before the rock: no wall, no stone, no
  // rock of this step, no deep water; and the walls and rock there already, which the new rock
  // must not touch at a corner alone either
  const ground = new Uint8Array(width * height);
  const fixed = new Uint8Array(width * height);
  for (let at = 0; at < ground.length; ++at) {
    const tile = grid.get(at % width, Math.floor(at / width));
    fixed[at] =
      tile === Tile.Wall || tile === Tile.Stone || tile === rules.tile ? 1 : 0;
    ground[at] = fixed[at] || tile === Tile.DeepWater ? 0 : 1;
  }
  const eligible = blocked.map((byte) => (byte ? 0 : 1));
  closeDiagonals(rock, fixed, eligible, level, width, height);
  fillGroundHoles(
    findGroundPockets(
      labelGround(ground, width, height),
      ground,
      rock,
      width,
      height,
    ),
    rock,
    eligible,
    rules.minLength,
  );
  joinCutOffGround(ground, rock, width, height);
  clearDiagonals(rock, fixed, level, width, height);
  dropSpecks(rock, rules.minLength, width, height);
  for (let at = 0; at < rock.length; ++at) {
    if (rock[at]) {
      stampTile(state, at % width, Math.floor(at / width), rules.tile);
    }
  }
}

/** Clears the pieces of rock, touching diagonally counting as one, of fewer than `minLength` tiles. */
function dropSpecks(
  rock: Uint8Array,
  minLength: number,
  width: number,
  height: number,
): void {
  for (const piece of findPieces(rock, width, height)) {
    if (piece.length < minLength) {
      for (const at of piece) {
        rock[at] = 0;
      }
    }
  }
}

/** 1 where a tile is not free, or lies within `clearance` tiles of one (Chebyshev). */
function clearanceMask(state: MapState, clearance: number): Uint8Array {
  const { width, height } = state.grid;
  const blocked = new Uint8Array(width * height);
  for (let y = 0; y < height; ++y) {
    for (let x = 0; x < width; ++x) {
      if (isFree(state, x, y)) {
        continue;
      }
      for (let dy = -clearance; dy <= clearance; ++dy) {
        for (let dx = -clearance; dx <= clearance; ++dx) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            blocked[ny * width + nx] = 1;
          }
        }
      }
    }
  }
  return blocked;
}

/** The ridge tiles less the share `gaps` of them where the gap noise is lowest. */
function keepUnbroken(
  ridge: readonly number[],
  { gapNoise, gaps }: RidgeRules,
  width: number,
): number[] {
  const scored = ridge.map((at) => ({
    at,
    level: gapNoise((at % width) + 0.5, Math.floor(at / width) + 0.5),
  }));
  scored.sort((a, b) => a.level - b.level || a.at - b.at);
  return scored.slice(Math.round(scored.length * gaps)).map(({ at }) => at);
}

/** The pieces of the marked tiles, 8-way, each a list of tile indices. */
function findPieces(
  marked: Uint8Array,
  width: number,
  height: number,
): number[][] {
  const seen = new Uint8Array(marked.length);
  const pieces: number[][] = [];
  for (let start = 0; start < marked.length; ++start) {
    if (!marked[start] || seen[start]) {
      continue;
    }
    seen[start] = 1;
    const piece = [start];
    for (let i = 0; i < piece.length; ++i) {
      const at = piece[i] ?? 0;
      const x = at % width;
      const y = Math.floor(at / width);
      for (let dy = -1; dy <= 1; ++dy) {
        for (let dx = -1; dx <= 1; ++dx) {
          const nx = x + dx;
          const ny = y + dy;
          const next = ny * width + nx;
          if (
            nx >= 0 &&
            nx < width &&
            ny >= 0 &&
            ny < height &&
            marked[next] &&
            !seen[next]
          ) {
            seen[next] = 1;
            piece.push(next);
          }
        }
      }
    }
    pieces.push(piece);
  }
  return pieces;
}
