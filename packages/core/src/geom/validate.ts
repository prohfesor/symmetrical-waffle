import type { Entity } from "./types.js";

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isFormula = (v: unknown): boolean => typeof v === "number" || typeof v === "string";

function isPointDef(v: unknown): boolean {
  if (!isRecord(v)) return false;
  return v.kind === "anchor" ? typeof v.ref === "string" : v.kind === "free" && isFormula(v.x) && isFormula(v.y);
}

function isSegment(v: unknown): boolean {
  if (!isRecord(v)) return false;
  return v.kind === "polar" ? isFormula(v.length) && isFormula(v.angle) : v.kind === "relative" && isFormula(v.dx) && isFormula(v.dy);
}

const isAxis = (v: unknown): boolean => isRecord(v) && isPointDef(v.p1) && isPointDef(v.p2);
const isArrayOf = (v: unknown, check: (item: unknown) => boolean): boolean => Array.isArray(v) && v.every(check);
const isOptional = (check: (v: unknown) => boolean) => (v: unknown) => v === undefined || check(v);
const isString = (v: unknown): boolean => typeof v === "string";
const isBoolean = (v: unknown): boolean => typeof v === "boolean";

/** The fields each kind of entity can't do without. Whether formulas and references make sense is the resolver's business. */
const ENTITY_FIELDS: Record<Entity["kind"], Record<string, (v: unknown) => boolean>> = {
  line: { p1: isPointDef, p2: isOptional(isPointDef), length: isOptional(isFormula), angle: isOptional(isFormula) },
  circle: { center: isPointDef, radius: isFormula },
  arc: { center: isPointDef, radius: isFormula, startAngle: isFormula, endAngle: isFormula },
  polyline: { start: isPointDef, segments: (v) => isArrayOf(v, isSegment) },
  rectangle: { corner: isPointDef, width: isFormula, height: isFormula, rotation: isOptional(isFormula) },
  mirror: { axis: isAxis, sources: (v) => isArrayOf(v, isString) },
};

/** What is structurally wrong with an entity from untrusted JSON, or null if it has the shape the code relies on. */
export function entityProblem(raw: unknown): string | null {
  if (!isRecord(raw)) return "Entity is not an object";
  if (typeof raw.id !== "string" || raw.id === "") return "Entity has no id";
  if (typeof raw.kind !== "string" || !Object.prototype.hasOwnProperty.call(ENTITY_FIELDS, raw.kind)) {
    return `Entity '${raw.id}' has an unknown kind '${String(raw.kind)}'`;
  }
  for (const [field, isValid] of Object.entries(ENTITY_FIELDS[raw.kind as Entity["kind"]])) {
    if (!isValid(raw[field])) return `Entity '${raw.id}' (${raw.kind}) has a missing or invalid '${field}'`;
  }
  return null;
}

const ENTITY_TARGETS = ["lineLength", "circleRadius", "circleDiameter", "arcRadius", "arcAngle"];

function isDimensionTarget(v: unknown): boolean {
  if (!isRecord(v)) return false;
  switch (v.kind) {
    case "pointDistance":
      return isString(v.from) && isString(v.to);
    case "lineAngle":
      return isString(v.line1) && isString(v.line2) && isOptional(isBoolean)(v.reversed1) && isOptional(isBoolean)(v.reversed2);
    default:
      return ENTITY_TARGETS.includes(String(v.kind)) && isString(v.entityId);
  }
}

/** Like {@link entityProblem}, for dimensions. */
export function dimensionProblem(raw: unknown): string | null {
  if (!isRecord(raw)) return "Dimension is not an object";
  if (typeof raw.id !== "string" || raw.id === "") return "Dimension has no id";
  if (!isDimensionTarget(raw.target)) return `Dimension '${raw.id}' has a missing or invalid target`;
  if (!Number.isFinite(raw.displayOffset)) return `Dimension '${raw.id}' has a missing or invalid 'displayOffset'`;
  return null;
}
