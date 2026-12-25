import { describe, expect, it } from "vitest";
import { resolveFullDocument } from "./document.js";
import { createEmptyDocument } from "./types.js";
import { dimensionProblem, entityProblem } from "./validate.js";

const origin = { kind: "free", x: 0, y: 0 };
const good = { id: "ok", kind: "circle", center: origin, radius: 5 };
const resolve = (entities: unknown[], dimensions: unknown[] = []) =>
  resolveFullDocument({ ...createEmptyDocument(), entities, dimensions } as never, "").drawing;

const BAD_ENTITIES: [string, unknown][] = [
  ["null", null],
  ["no id", { kind: "circle", center: origin, radius: 5 }],
  ["a numeric id", { ...good, id: 5 }],
  ["an unknown kind", { id: "x", kind: "spline" }],
  ["a kind named like an Object member", { id: "x", kind: "toString" }],
  ["a circle without a center", { id: "x", kind: "circle", radius: 5 }],
  ["a mirror without an axis", { id: "x", kind: "mirror", sources: [] }],
  ["a mirror without sources", { id: "x", kind: "mirror", axis: { p1: origin, p2: origin } }],
  ["a polyline with a broken segment", { id: "x", kind: "polyline", start: origin, segments: [null], closed: false }],
];

const BAD_DIMENSIONS: [string, unknown][] = [
  ["null", null],
  ["no target", { id: "d", displayOffset: 1 }],
  ["an unknown target", { id: "d", target: { kind: "area", entityId: "ok" }, displayOffset: 1 }],
  ["an angle with one line", { id: "d", target: { kind: "lineAngle", line1: "ok" }, displayOffset: 1 }],
  ["no offset", { id: "d", target: { kind: "circleRadius", entityId: "ok" } }],
];

describe("malformed documents", () => {
  it.each(BAD_ENTITIES)("REGRESSION: an entity that is/has %s is reported, and the rest is still drawn", (_name, bad) => {
    expect(entityProblem(bad)).not.toBeNull();
    const drawing = resolve([bad, good]);
    expect(drawing.entities.map((e) => e.id)).toEqual(["ok"]);
    expect(drawing.issues).toHaveLength(1);
  });

  it.each(BAD_DIMENSIONS)("REGRESSION: a dimension that is/has %s is reported, not thrown", (_name, bad) => {
    expect(dimensionProblem(bad)).not.toBeNull();
    const drawing = resolve([good], [bad]);
    expect(drawing.dimensions).toEqual([]);
    expect(drawing.issues).toHaveLength(1);
    expect(drawing.bounds).not.toBeNull();
  });

  it("REGRESSION: a point reference without a dot is an issue, not a crash", () => {
    const drawing = resolve(
      [{ ...good, id: "bad", center: { kind: "anchor", ref: "foo" } }, good],
      [{ id: "d", target: { kind: "pointDistance", from: "foo", to: "ok.center" }, displayOffset: 1 }],
    );
    expect(drawing.entities.map((e) => e.id)).toEqual(["ok"]);
    expect(drawing.issues).toMatchObject([{ entityId: "bad" }, { dimensionId: "d" }]);
    expect(drawing.issues.every((i) => /Invalid point reference 'foo'/.test(i.message))).toBe(true);
  });

  it("accepts every valid shape, including optional fields left out", () => {
    const valid = [
      good,
      { id: "l", kind: "line", mode: "polar", p1: origin, length: "=w", angle: 0 },
      { id: "p", kind: "polyline", start: origin, segments: [{ kind: "relative", dx: 1, dy: 1 }], closed: false },
      { id: "r", kind: "rectangle", corner: { kind: "anchor", ref: "l.p1" }, width: 1, height: "=2" },
      { id: "m", kind: "mirror", axis: { p1: origin, p2: origin }, sources: ["r"] },
    ];
    expect(valid.map(entityProblem)).toEqual(valid.map(() => null));
  });
});
