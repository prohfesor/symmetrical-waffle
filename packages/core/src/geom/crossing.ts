import { distance } from "../math.js";
import { Vec2 } from "./resolved-types.js";

/** Lines whose directions differ by less than this (the sine of the angle) count as parallel. */
const PARALLEL_EPSILON = 1e-6;

interface Segment {
  p1: Vec2;
  p2: Vec2;
}

/** Where two lines, extended as far as needed, cross. */
export interface Crossing {
  vertex: Vec2;
  /** Unit directions of the two lines, from their p1 to their p2. */
  directions: [Vec2, Vec2];
}

const minus = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
const cross = (a: Vec2, b: Vec2): number => a.x * b.y - a.y * b.x;

function direction({ p1, p2 }: Segment): Vec2 {
  const length = distance(p1, p2) || 1;
  return { x: (p2.x - p1.x) / length, y: (p2.y - p1.y) / length };
}

/** Null if the lines are parallel, or one of them has no length and so no direction. */
export function lineCrossing(a: Segment, b: Segment): Crossing | null {
  const u = direction(a);
  const v = direction(b);
  const sine = cross(u, v);
  if (Math.abs(sine) < PARALLEL_EPSILON) return null;
  const along = cross(minus(b.p1, a.p1), v) / sine;
  return { vertex: { x: a.p1.x + u.x * along, y: a.p1.y + u.y * along }, directions: [u, v] };
}

/** Which of the four angles at a crossing `p` lies in: for each line, whether that angle opens against the line's direction. */
export function angleSideAt({ vertex, directions: [u, v] }: Crossing, p: Vec2): { reversed1: boolean; reversed2: boolean } {
  const d = minus(p, vertex);
  const sine = cross(u, v);
  return { reversed1: cross(d, v) / sine < 0, reversed2: cross(u, d) / sine < 0 };
}
