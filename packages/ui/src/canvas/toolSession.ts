import {
  angleSideAt,
  Dimension,
  DimensionTarget,
  distance,
  Entity,
  generateId,
  lineCrossing,
  ResolvedDrawing,
  ResolvedEntity,
  roundTo,
  Vec2,
} from "@wafflecad/core";
import { buildArc, buildCircle, buildLine, buildMirror, buildPolyline, buildRectangle, ClickPoint } from "../tools/build.js";
import type { ToolId } from "../tools/types.js";
import { hitTestEntities } from "./hitTest.js";

/**
 * The in-progress state of the active drawing tool: the points clicked so far,
 * and (for most dimension tools) the entities chosen to dimension. Kept free of
 * React and the DOM so the click-by-click behaviour of every tool is testable.
 */
export interface ToolSession {
  clicks: ClickPoint[];
  /** Dimension tools: ids of the entities to measure (two only for the angle between lines). */
  dimTargets: string[];
  /** Mirror tool: ids of the entities chosen to be mirrored. */
  picked: string[];
  /** Mirror tool: true once the choice is confirmed and the axis is being defined. */
  axisStage: boolean;
}

export const EMPTY_SESSION: ToolSession = { clicks: [], dimTargets: [], picked: [], axisStage: false };

export type Commit = { kind: "entity"; entity: Entity } | { kind: "dimension"; dimension: Dimension };

export interface Step {
  session: ToolSession;
  /** Set when this click completed a shape or dimension. */
  commit?: Commit;
}

const keep = (session: ToolSession): Step => ({ session });
const pending = (clicks: ClickPoint[]): Step => ({ session: { ...EMPTY_SESSION, clicks } });
const done = (commit: Commit): Step => ({ session: EMPTY_SESSION, commit });
const doneEntity = (entity: Entity): Step => done({ kind: "entity", entity });

function sameSpot(a: Vec2, b: Vec2): boolean {
  return distance(a, b) < 1e-9;
}

/**
 * The point the *next* click's direction is measured from, for Shift angle
 * snap: a line's first point, an arc's center (for both its start and end
 * angle clicks), or a polyline's most recent vertex. Null when the next click
 * has no direction to constrain (the first click of any shape).
 */
export function angleSnapReference(tool: ToolId, session: ToolSession): Vec2 | null {
  const { clicks } = session;
  if (clicks.length === 0) return null;
  if (tool === "line" || tool === "arc" || tool === "mirror") return clicks[0].world;
  if (tool === "polyline") return clicks[clicks.length - 1].world;
  return null;
}

/**
 * Feeds one click into the active tool.
 *
 * @param click where the click landed after snapping
 * @param raw   the unsnapped cursor position -- used to pick entities to dimension and to place dimension lines, where a grid snap would only get in the way
 * @param hitRadius pick tolerance in drawing units
 */
export function advanceTool(
  tool: ToolId,
  session: ToolSession,
  click: ClickPoint,
  raw: Vec2,
  drawing: ResolvedDrawing,
  hitRadius: number,
): Step {
  const { clicks } = session;
  switch (tool) {
    case "line":
      return clicks.length === 0 ? pending([click]) : doneEntity(buildLine(clicks[0], click));
    case "circle":
      return clicks.length === 0 ? pending([click]) : doneEntity(buildCircle(clicks[0], click.world));
    case "rectangle":
      return clicks.length === 0 ? pending([click]) : doneEntity(buildRectangle(clicks[0], click.world));
    case "arc":
      if (clicks.length === 0) return pending([click]);
      // Only the center can anchor to existing geometry; the start/end clicks just set directions.
      if (clicks.length === 1) return pending([...clicks, { world: click.world, snapRef: null }]);
      return doneEntity(buildArc(clicks[0], clicks[1].world, click.world));
    case "polyline":
      // A double-click delivers two pointer-downs at one spot; don't create a zero-length segment out of it.
      if (clicks.length > 0 && sameSpot(clicks[clicks.length - 1].world, click.world)) return keep(session);
      return pending([...clicks, click]);
    case "dim-linear":
      return advanceDimension(session, raw, drawing, hitRadius, (hit) =>
        hit.kind === "line"
          ? { target: { kind: "lineLength", entityId: hit.id }, offsetAt: (at) => signedOffset(hit.p1, hit.p2, at) }
          : null,
      );
    case "dim-radius":
      return advanceDimension(session, raw, drawing, hitRadius, (hit) =>
        hit.kind === "circle" || hit.kind === "arc" ? round(hit, hit.kind === "circle" ? "circleRadius" : "arcRadius") : null,
      );
    case "dim-diameter":
      return advanceDimension(session, raw, drawing, hitRadius, (hit) => (hit.kind === "circle" ? round(hit, "circleDiameter") : null));
    case "dim-angle":
      return advanceAngle(session, raw, drawing, hitRadius);
    case "dim-distance":
      return advanceDistance(session, click, raw);
    case "mirror":
      return advanceMirror(session, click, raw, drawing, hitRadius);
    case "select":
      return keep(session);
  }
}

/** Mirror tool: click entities to pick them, Enter to confirm, then two clicks for the axis. */
function advanceMirror(session: ToolSession, click: ClickPoint, raw: Vec2, drawing: ResolvedDrawing, hitRadius: number): Step {
  if (!session.axisStage) {
    const hit = hitTestEntities(drawing, raw, hitRadius);
    if (!hit) return keep(session);
    // Picking a mirrored copy picks the mirror that made it, so symmetry can be stacked.
    const id = hit.derivedFrom ?? hit.id;
    const picked = session.picked.includes(id) ? session.picked.filter((p) => p !== id) : [...session.picked, id];
    return { session: { ...session, picked } };
  }
  if (session.clicks.length === 0) return { session: { ...session, clicks: [click] } };
  return doneEntity(buildMirror(session.clicks[0], click, session.picked));
}

/** Enter: finishes a polyline, or confirms the mirror tool's picked entities. */
export function finishActiveTool(tool: ToolId, session: ToolSession): Step {
  if (tool === "polyline") return finishPolyline(session);
  if (tool === "mirror" && !session.axisStage && session.picked.length > 0) return { session: { ...session, axisStage: true } };
  return keep(session);
}

/** Switching away from `tool`: a polyline with enough points is finished, anything else in progress is dropped. */
export function leaveTool(tool: ToolId, session: ToolSession): Step {
  const { commit } = tool === "polyline" ? finishPolyline(session) : keep(session);
  return { session: EMPTY_SESSION, commit };
}

/** Undo while drawing: takes back the last click (or mirror pick). Null when nothing is in progress. */
export function undoToolClick(session: ToolSession): ToolSession | null {
  if (session.clicks.length > 0) return { ...session, clicks: session.clicks.slice(0, -1) };
  if (session.dimTargets.length > 0) return { ...session, dimTargets: session.dimTargets.slice(0, -1) };
  if (session.axisStage) return { ...session, axisStage: false };
  if (session.picked.length > 0) return { ...session, picked: session.picked.slice(0, -1) };
  return null;
}

/** What a dimension of some entity measures, and how far from it a dimension placed at a point is. */
interface Measurable {
  target: DimensionTarget;
  offsetAt: (at: Vec2) => number;
}

/** A dimension of a circle or an arc, placed by its distance from the curve. */
function round(
  { id, center, radius }: { id: string; center: Vec2; radius: number },
  kind: "circleRadius" | "circleDiameter" | "arcRadius" | "arcAngle",
): Measurable {
  return { target: { kind, entityId: id }, offsetAt: (at) => distance(center, at) - radius };
}

function doneDimension({ target, offsetAt }: Measurable, at: Vec2): Step {
  return done({ kind: "dimension", dimension: { id: generateId("dim"), target, displayOffset: roundTo(offsetAt(at)) } });
}

/** Two-click dimension flow: the first click picks an entity that `measure` accepts, the second places the dimension. */
function advanceDimension(
  session: ToolSession,
  raw: Vec2,
  drawing: ResolvedDrawing,
  hitRadius: number,
  measure: (entity: ResolvedEntity) => Measurable | null,
): Step {
  if (session.dimTargets.length === 0) {
    const hit = hitTestEntities(drawing, raw, hitRadius);
    return hit && measure(hit) ? { session: { ...EMPTY_SESSION, dimTargets: [hit.id] } } : keep(session);
  }
  const target = drawing.entities.find((e) => e.id === session.dimTargets[0]);
  const measurable = target ? measure(target) : null;
  return measurable ? doneDimension(measurable, raw) : { session: EMPTY_SESSION };
}

/** Angle dimension: an arc, or two lines that cross somewhere, and then the place of the dimension. */
function advanceAngle(session: ToolSession, raw: Vec2, drawing: ResolvedDrawing, hitRadius: number): Step {
  if (session.dimTargets.length === 0) {
    const hit = hitTestEntities(drawing, raw, hitRadius);
    return hit?.kind === "arc" || hit?.kind === "line" ? { session: { ...EMPTY_SESSION, dimTargets: [hit.id] } } : keep(session);
  }
  const [first, second] = session.dimTargets.map((id) => drawing.entities.find((e) => e.id === id));
  if (first?.kind === "arc") return doneDimension(round(first, "arcAngle"), raw);
  if (first?.kind !== "line") return { session: EMPTY_SESSION };
  if (session.dimTargets.length === 1) {
    // Only lines that make an angle with the first one can be hit, so the first can't get in the way where they meet.
    const candidates = drawing.entities.filter((e) => e.kind === "line" && lineCrossing(first, e) !== null);
    const hit = hitTestEntities({ ...drawing, entities: candidates }, raw, hitRadius);
    return hit ? { session: { ...session, dimTargets: [first.id, hit.id] } } : keep(session);
  }
  const crossing = second?.kind === "line" ? lineCrossing(first, second) : null;
  if (!second || !crossing) return { session: EMPTY_SESSION };
  const offsetAt = (at: Vec2) => distance(crossing.vertex, at);
  if (roundTo(offsetAt(raw)) === 0) return keep(session); // right on the crossing: no telling which angle is meant
  const target: DimensionTarget = { kind: "lineAngle", line1: first.id, line2: second.id, ...angleSideAt(crossing, raw) };
  return doneDimension({ target, offsetAt }, raw);
}

/** Is the next click only good for picking an existing point of the drawing? */
export function picksExistingPoint(tool: ToolId, session: ToolSession): boolean {
  return tool === "dim-distance" && session.clicks.length < 2;
}

/** Distance dimension: two clicks on existing points, the third places the dimension. */
function advanceDistance(session: ToolSession, click: ClickPoint, raw: Vec2): Step {
  const [from, to] = session.clicks;
  if (to) {
    const target: DimensionTarget = { kind: "pointDistance", from: from.snapRef!, to: to.snapRef! };
    return doneDimension({ target, offsetAt: (at) => signedOffset(from.world, to.world, at) }, raw);
  }
  if (click.snapRef === null || (from && sameSpot(from.world, click.world))) return keep(session);
  return pending([...session.clicks, click]);
}

/** Signed perpendicular distance from the line a->b to p (positive on the left of a->b). */
function signedOffset(a: Vec2, b: Vec2, p: Vec2): number {
  const len = distance(a, b) || 1;
  return ((p.x - a.x) * -(b.y - a.y) + (p.y - a.y) * (b.x - a.x)) / len;
}

/** Completes the polyline in progress (Enter / double-click). Needs at least two distinct points. */
export function finishPolyline(session: ToolSession, closed = false): Step {
  const clicks = session.clicks.filter((c, i) => i === 0 || !sameSpot(session.clicks[i - 1].world, c.world));
  return clicks.length >= 2 ? doneEntity(buildPolyline(clicks, closed)) : keep(session);
}
