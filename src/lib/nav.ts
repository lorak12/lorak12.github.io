export type Dir = "up" | "down" | "left" | "right";

// Screen coordinates: y grows downward.
const DIR_ANGLE: Record<Dir, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
const MAX_OFFSET = (67.5 * Math.PI) / 180;

export function nearestInDirection(
  points: { id: string; x: number; y: number }[],
  currentId: string,
  dir: Dir,
): string | null {
  const cur = points.find((p) => p.id === currentId);
  if (!cur) return null;
  let best: string | null = null;
  let bestScore = Infinity;
  for (const p of points) {
    if (p.id === currentId) continue;
    const dx = p.x - cur.x;
    const dy = p.y - cur.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) continue;
    let off = Math.atan2(dy, dx) - DIR_ANGLE[dir];
    off = Math.atan2(Math.sin(off), Math.cos(off)); // wrap to (-π, π]
    if (Math.abs(off) > MAX_OFFSET) continue;
    const score = dist * (1 + (2 * Math.abs(off)) / (Math.PI / 2));
    if (score < bestScore) {
      bestScore = score;
      best = p.id;
    }
  }
  return best;
}
