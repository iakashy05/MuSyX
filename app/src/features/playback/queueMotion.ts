export const ROW_HEIGHT = 64;

// Cross the midpoint by a few pixels before switching slots. This keeps a
// resting finger near the boundary from reversing the neighbouring animation.
export function dropIndex(top: number, previous: number) {
  const distance = top - previous * ROW_HEIGHT;
  return Math.abs(distance) > ROW_HEIGHT / 2 + 6 ? Math.round(top / ROW_HEIGHT) : previous;
}

export function edgeSpeed(finger: number, height: number) {
  const edge = Math.min(64, height / 3);
  if (edge <= 0) return 0;
  const depth = finger < edge ? finger - edge : Math.max(0, finger - height + edge);
  const fraction = Math.min(1, Math.abs(depth) / edge);
  return Math.sign(depth) * fraction * fraction * 0.52;
}

export function rowShift(drag: { from: number; to: number } | null, index: number) {
  if (!drag) return 0;
  if (index > drag.from && index <= drag.to) return -ROW_HEIGHT;
  if (index < drag.from && index >= drag.to) return ROW_HEIGHT;
  return 0;
}
