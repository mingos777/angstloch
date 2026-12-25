import { Tile } from '../src';
import type { Grid, Point } from '../src';

export type DisplayMode = 'simple' | 'roguelike';

/** The ANSI terminal palette of the user's game. */
export const Color = {
  Black: '#000000',
  Red: '#aa0000',
  Green: '#00aa00',
  Yellow: '#aa5500',
  Blue: '#0000aa',
  Magenta: '#aa00aa',
  Cyan: '#00aaaa',
  White: '#aaaaaa',
  BrightBlack: '#555555',
  BrightRed: '#ff5555',
  BrightGreen: '#55ff55',
  BrightYellow: '#ffff55',
  BrightBlue: '#5555ff',
  BrightMagenta: '#ff55ff',
  BrightCyan: '#55ffff',
  BrightWhite: '#ffffff',
};

const COLORS: Readonly<Record<number, string>> = {
  [Tile.Wall]: '#26262c',
  [Tile.Floor]: '#d8d2c4',
  [Tile.Door]: '#c8783c',
  [Tile.Grass]: '#00aa00',
  [Tile.Tree]: '#2f5d34',
  [Tile.Road]: '#b48a5a',
  [Tile.ShallowWater]: '#4a8fd8',
  [Tile.DeepWater]: '#1f4a9c',
  [Tile.Bridge]: '#8a5a2a',
  [Tile.Mud]: '#231c16',
  [Tile.Reeds]: '#3f7f3f',
  [Tile.DeadTree]: '#6b6258',
  [Tile.Stone]: '#26262c',
  [Tile.Grave]: '#aaaaaa',
  [Tile.Sand]: '#e6d28c',
  [Tile.Vine]: '#4b6b1f',
};

/** The color of a tile of the game's own, which the playground does not know. */
const UNKNOWN_COLOR = Color.Magenta;

const SIMPLE_EXIT_COLOR = '#4a7fc8';

const GLYPHS: Readonly<Record<number, { glyph: string; color: string }>> = {
  [Tile.Wall]: { glyph: '#', color: Color.BrightBlack },
  [Tile.Floor]: { glyph: '.', color: Color.White },
  [Tile.Door]: { glyph: '+', color: Color.Yellow },
  [Tile.Grass]: { glyph: '.', color: Color.Green },
  [Tile.Tree]: { glyph: 'T', color: Color.BrightGreen },
  [Tile.Road]: { glyph: '.', color: Color.Yellow },
  [Tile.Bridge]: { glyph: '#', color: Color.Yellow },
  [Tile.ShallowWater]: { glyph: '≈', color: Color.BrightBlue },
  [Tile.DeepWater]: { glyph: '≈', color: Color.Blue },
  [Tile.Mud]: { glyph: ',', color: Color.BrightBlack },
  [Tile.Reeds]: { glyph: '"', color: Color.Green },
  [Tile.DeadTree]: { glyph: 'T', color: Color.White },
  [Tile.Stone]: { glyph: '^', color: Color.BrightBlack },
  [Tile.Grave]: { glyph: '+', color: Color.White },
  [Tile.Sand]: { glyph: '.', color: Color.BrightYellow },
  [Tile.Vine]: { glyph: 'V', color: Color.Green },
};

/** A tile of the game's own, which the playground does not know. */
const UNKNOWN_GLYPH = { glyph: '?', color: Color.BrightMagenta };

const EXIT_GLYPH = { glyph: '.', color: Color.BrightBlue };

/** Whether all eight neighbors are walls (out of bounds counts as wall). */
function isBuried(grid: Grid, x: number, y: number): boolean {
  for (let dy = -1; dy <= 1; ++dy) {
    for (let dx = -1; dx <= 1; ++dx) {
      if (grid.get(x + dx, y + dy) !== Tile.Wall) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Resizes the canvas to fit the grid and paints every tile, either as plain
 * colored squares or as colored ASCII glyphs on black. `exits` are floor
 * tiles that get highlighted.
 */
export function drawGrid(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  grid: Grid,
  tileSize: number,
  mode: DisplayMode,
  exits: Point[] = [],
): void {
  canvas.width = grid.width * tileSize;
  canvas.height = grid.height * tileSize;

  if (mode === 'simple') {
    for (let y = 0; y < grid.height; ++y) {
      for (let x = 0; x < grid.width; ++x) {
        context.fillStyle = COLORS[grid.get(x, y)] ?? UNKNOWN_COLOR;
        context.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
      }
    }
    context.fillStyle = SIMPLE_EXIT_COLOR;
    for (const { x, y } of exits) {
      context.fillRect(
        x * tileSize + tileSize / 4,
        y * tileSize + tileSize / 4,
        tileSize / 2,
        tileSize / 2,
      );
    }
    return;
  }

  context.fillStyle = '#000000';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = `${String(tileSize)}px monospace`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const glyphAt = (
    x: number,
    y: number,
    glyph: string,
    color: string,
  ): void => {
    context.fillStyle = color;
    context.fillText(glyph, (x + 0.5) * tileSize, (y + 0.5) * tileSize);
  };
  for (let y = 0; y < grid.height; ++y) {
    for (let x = 0; x < grid.width; ++x) {
      const tile = grid.get(x, y);
      if (tile === Tile.Wall && isBuried(grid, x, y)) {
        continue;
      }
      const { glyph, color } = GLYPHS[tile] ?? UNKNOWN_GLYPH;
      glyphAt(x, y, glyph, color);
    }
  }
  for (const { x, y } of exits) {
    // repaint the cell so the glyph underneath doesn't show through
    context.fillStyle = '#000000';
    context.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
    glyphAt(x, y, EXIT_GLYPH.glyph, EXIT_GLYPH.color);
  }
}
