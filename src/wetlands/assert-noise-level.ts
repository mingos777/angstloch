/** Throws a `RangeError` unless the value is a noise level, from -1 to 1. */
export function assertNoiseLevel(name: string, value: number): void {
  if (!(value >= -1 && value <= 1)) {
    throw new RangeError(
      `${name} must be between -1 and 1, got ${String(value)}`,
    );
  }
}
