import { angleOf, ccwSpanDeg, distance, polar } from "../../math.js";
import { lineCrossing } from "../crossing.js";
import { formatNumber } from "../format.js";
import { ResolvedDimension, ResolvedEntity, ResolvedLine, Vec2 } from "../resolved-types.js";
import { Dimension } from "../types.js";
import { ResolveContext } from "./entities.js";

const DEFAULT_PRECISION = 2;
/** Where on a circle a radius/diameter leader is drawn. */
const CIRCLE_LEADER_ANGLE_DEG = 45;

function findEntity<K extends ResolvedEntity["kind"]>(
  ctx: ResolveContext,
  dim: Dimension,
  entityId: string,
  kind: K,
): Extract<ResolvedEntity, { kind: K }> | null {
  const entity = ctx.entities.get(entityId);
  if (entity?.kind === kind) return entity as Extract<ResolvedEntity, { kind: K }>;
  ctx.report({ dimensionId: dim.id, message: `Dimension '${dim.id}' targets missing/invalid ${kind} '${entityId}'` });
  return null;
}

function linearDimension(id: string, p1: Vec2, p2: Vec2, offset: number, text: string, value: number): ResolvedDimension {
  const length = distance(p1, p2) || 1;
  // Unit normal, rotated 90 deg CCW from the p1->p2 direction.
  const nx = -(p2.y - p1.y) / length;
  const ny = (p2.x - p1.x) / length;
  const dimLineP1: Vec2 = { x: p1.x + nx * offset, y: p1.y + ny * offset };
  const dimLineP2: Vec2 = { x: p2.x + nx * offset, y: p2.y + ny * offset };
  const textPos: Vec2 = { x: (dimLineP1.x + dimLineP2.x) / 2, y: (dimLineP1.y + dimLineP2.y) / 2 };
  return { id, kind: "linear", value, p1, p2, dimLineP1, dimLineP2, textPos, text };
}

function leaderDimension(
  id: string,
  kind: "radius" | "diameter",
  center: Vec2,
  radius: number,
  angleDeg: number,
  offset: number,
  value: number,
  text: string,
): ResolvedDimension {
  const leaderEnd = polar(center, radius + offset, angleDeg);
  return { id, kind, value, center, onCircle: polar(center, radius, angleDeg), leaderEnd, textPos: leaderEnd, text };
}

function angularDimension(
  id: string,
  center: Vec2,
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number,
  extensionLines: [Vec2, Vec2][],
  fmt: (v: number) => string,
): ResolvedDimension {
  const value = ccwSpanDeg(startAngleDeg, endAngleDeg);
  return {
    id,
    kind: "angular",
    value,
    center,
    radius,
    arcStart: polar(center, radius, startAngleDeg),
    arcEnd: polar(center, radius, endAngleDeg),
    startAngleDeg,
    endAngleDeg,
    extensionLines,
    textPos: polar(center, radius, startAngleDeg + value / 2),
    text: `${fmt(value)}°`,
  };
}

/** One side of an angle between two lines: a ray from their crossing along one of the lines. */
function angleSide(line: ResolvedLine, vertex: Vec2, direction: Vec2, reversed: boolean, radius: number) {
  const sign = reversed ? -1 : 1;
  const ray: Vec2 = { x: direction.x * sign, y: direction.y * sign };
  const pointAt = (along: number): Vec2 => ({ x: vertex.x + ray.x * along, y: vertex.y + ray.y * along });
  const ends = [line.p1, line.p2].map((p) => (p.x - vertex.x) * ray.x + (p.y - vertex.y) * ray.y);
  const nearest = Math.min(Math.max(radius, Math.min(...ends)), Math.max(...ends));
  const reachesArc = Math.abs(nearest - radius) < 1e-9;
  return {
    angleDeg: angleOf({ x: 0, y: 0 }, ray),
    extensionLines: reachesArc ? [] : [[pointAt(nearest), pointAt(radius)] as [Vec2, Vec2]],
  };
}

/** Computes a dimension's display geometry from already-resolved entities; null (plus an issue) if its target is missing. */
export function resolveDimension(dim: Dimension, ctx: ResolveContext): ResolvedDimension | null {
  const precision = dim.precision ?? DEFAULT_PRECISION;
  const offset = dim.displayOffset;
  const fmt = (v: number) => formatNumber(v, precision);
  const target = dim.target;

  switch (target.kind) {
    case "lineLength": {
      const line = findEntity(ctx, dim, target.entityId, "line");
      return line && linearDimension(dim.id, line.p1, line.p2, offset, fmt(line.length), line.length);
    }
    case "pointDistance": {
      const p1 = ctx.point(target.from);
      const p2 = ctx.point(target.to);
      if (!p1 || !p2) {
        ctx.report({ dimensionId: dim.id, message: `Dimension '${dim.id}' references an unresolved point` });
        return null;
      }
      const value = distance(p1, p2);
      return linearDimension(dim.id, p1, p2, offset, fmt(value), value);
    }
    case "circleRadius":
    case "circleDiameter": {
      const circle = findEntity(ctx, dim, target.entityId, "circle");
      if (!circle) return null;
      const isDiameter = target.kind === "circleDiameter";
      const value = isDiameter ? circle.radius * 2 : circle.radius;
      const text = `${isDiameter ? "⌀" : "R"}${fmt(value)}`;
      return leaderDimension(
        dim.id,
        isDiameter ? "diameter" : "radius",
        circle.center,
        circle.radius,
        CIRCLE_LEADER_ANGLE_DEG,
        offset,
        value,
        text,
      );
    }
    case "arcRadius": {
      const arc = findEntity(ctx, dim, target.entityId, "arc");
      if (!arc) return null;
      const midAngle = arc.startAngleDeg + ccwSpanDeg(arc.startAngleDeg, arc.endAngleDeg) / 2;
      return leaderDimension(dim.id, "radius", arc.center, arc.radius, midAngle, offset, arc.radius, `R${fmt(arc.radius)}`);
    }
    case "arcAngle": {
      const arc = findEntity(ctx, dim, target.entityId, "arc");
      if (!arc) return null;
      return angularDimension(dim.id, arc.center, arc.radius + offset, arc.startAngleDeg, arc.endAngleDeg, [], fmt);
    }
    case "lineAngle": {
      const line1 = findEntity(ctx, dim, target.line1, "line");
      const line2 = findEntity(ctx, dim, target.line2, "line");
      if (!line1 || !line2) return null;
      const crossing = lineCrossing(line1, line2);
      if (!crossing) {
        ctx.report({
          dimensionId: dim.id,
          message: `Dimension '${dim.id}': '${line1.id}' and '${line2.id}' form no angle (parallel, or without a length)`,
        });
        return null;
      }
      const { vertex, directions } = crossing;
      const radius = Math.abs(offset);
      const side1 = angleSide(line1, vertex, directions[0], target.reversed1 ?? false, radius);
      const side2 = angleSide(line2, vertex, directions[1], target.reversed2 ?? false, radius);
      // Two rays make an angle and its reflex; the dimension is always the one below 180 degrees.
      const [from, to] = ccwSpanDeg(side1.angleDeg, side2.angleDeg) < 180 ? [side1, side2] : [side2, side1];
      const extensionLines = [...from.extensionLines, ...to.extensionLines];
      return angularDimension(dim.id, vertex, radius, from.angleDeg, to.angleDeg, extensionLines, fmt);
    }
  }
}
