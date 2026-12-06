/** Pointer-follow card tilt: degrees for rotateX / rotateY, flat at the centre, ±max at the edges. */
export function tiltFor(
  rect: { left: number; top: number; width: number; height: number },
  x: number,
  y: number,
  max: number,
): { rx: number; ry: number } {
  if (rect.width <= 0 || rect.height <= 0) return { rx: 0, ry: 0 };
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const nx = clamp((x - rect.left - rect.width / 2) / (rect.width / 2));
  const ny = clamp((y - rect.top - rect.height / 2) / (rect.height / 2));
  // `|| 0` turns -0 into 0. Top edge gives a positive rx, right edge a positive ry.
  return { rx: -ny * max || 0, ry: nx * max || 0 };
}
