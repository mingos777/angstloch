import type { Clearing } from './clearing';

/** Whether a tile lies inside the oval of a clearing. Its ragged edge, which is not on record, strays from the oval to both sides. */
export function isInClearing(
  { x: cx, y: cy, radiusX, radiusY, angle }: Clearing,
  x: number,
  y: number,
): boolean {
  const radians = (angle * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  const [dx, dy] = [x - cx, y - cy];
  return (
    Math.hypot(
      (dx * cos + dy * sin) / radiusX,
      (dy * cos - dx * sin) / radiusY,
    ) <= 1
  );
}
