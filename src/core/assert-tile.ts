/** Throws a `RangeError` unless the value is a tile: a whole number from 0 to 255, one of the `Tile` values or one of the game's own. */
export function assertTile(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 0 || value > 255) {
    throw new RangeError(
      `${name} must be a tile, a whole number from 0 to 255, got ${String(value)}`,
    );
  }
}
