import { describe, expect, it } from "vitest";
import { exportDxf } from "../dxf/index.js";
import { resolveFullDocument } from "./document.js";
import { createEmptyDocument, DimensionTarget, Entity } from "./types.js";

type Point = [number, number];
const free = ([x, y]: Point) => ({ kind: "free" as const, x, y });
const line = (id: string, from: Point, to: Point): Entity => ({ id, kind: "line", mode: "twoPoint", p1: free(from), p2: free(to) });

function measure(entities: Entity[], target: Partial<DimensionTarget> = {}, displayOffset = 5, params = "") {
  const dimension = { id: "d", target: { kind: "lineAngle", line1: "a", line2: "b", ...target } as DimensionTarget, displayOffset };
  return resolveFullDocument({ ...createEmptyDocument(), entities, dimensions: [dimension] }, params).drawing;
}

function angular(...args: Parameters<typeof measure>) {
  const drawing = measure(...args);
  expect(drawing.issues).toEqual([]);
  const d = drawing.dimensions[0];
  if (d.kind !== "angular") throw new Error("expected an angular dimension");
  return d;
}

describe("angle between two lines", () => {
  const flat = line("a", [0, 0], [10, 0]);
  const slanted = line("b", [0, 0], [10, 10]);

  it("measures the angle that opens towards both p2, whichever line comes first", () => {
    for (const target of [{}, { line1: "b", line2: "a" }]) {
      const d = angular([flat, slanted], target);
      expect(d).toMatchObject({ radius: 5, text: "45°", extensionLines: [] });
      expect(d.center.x).toBeCloseTo(0, 9);
      expect(d.startAngleDeg).toBeCloseTo(0, 9);
      expect(d.endAngleDeg).toBeCloseTo(45, 9);
      expect(d.textPos.y).toBeGreaterThan(0);
    }
  });

  it.each([
    [true, false, 135, 112.5],
    [true, true, 45, 202.5],
    [false, true, 135, 292.5],
  ])("measures the other angles at the crossing (reversed: %s, %s)", (reversed1, reversed2, value, middleDeg) => {
    const d = angular([flat, slanted], { reversed1, reversed2 });
    expect(d.value).toBeCloseTo(value, 9);
    expect(d.textPos.x).toBeCloseTo(5 * Math.cos((middleDeg * Math.PI) / 180), 9);
    expect(d.textPos.y).toBeCloseTo(5 * Math.sin((middleDeg * Math.PI) / 180), 9);
  });

  it("extends lines that end before, start after or lie behind the arc", () => {
    const upright = line("b", [0, -2], [0, -8]);
    const ends = (d: ReturnType<typeof angular>) =>
      d.extensionLines.map((l) => l.map((p) => [p.x, p.y].map((v) => Math.round(v * 1e6) / 1e6 + 0)));
    const { extensionLines: beyond } = angular([line("a", [0, 0], [3, 0]), slanted]);
    expect(beyond).toEqual([
      [
        { x: 3, y: 0 },
        { x: 5, y: 0 },
      ],
    ]);
    const gap = angular([line("a", [7, 0], [9, 0]), upright], { reversed2: true });
    expect(gap.text).toBe("90°");
    expect(ends(gap)).toEqual([
      [
        [7, 0],
        [5, 0],
      ],
      [
        [0, -2],
        [0, 5],
      ],
    ]);
  });

  it("follows the parameters", () => {
    const steep: Entity = { id: "b", kind: "line", mode: "polar", p1: free([0, 0]), length: 10, angle: "=tilt" };
    expect(angular([flat, steep], {}, 5, "tilt = 30").text).toBe("30°");
    // Past a half turn it is still the smaller angle, now on the other side.
    const past = angular([flat, steep], {}, 5, "tilt = 200");
    expect(past.text).toBe("160°");
    expect(past.textPos.y).toBeLessThan(0);
  });

  it("works on a mirrored copy", () => {
    const mirror: Entity = { id: "m", kind: "mirror", axis: { p1: free([0, 0]), p2: free([10, 0]) }, sources: ["b"] };
    expect(angular([flat, slanted, mirror], { line1: "b", line2: "m.b" }).text).toBe("90°");
  });

  it("reports parallel lines, lines without a length and missing lines", () => {
    const issue = (b: Entity) => {
      const drawing = measure([flat, b]);
      expect(drawing.dimensions).toEqual([]);
      return drawing.issues.find((i) => i.dimensionId === "d")?.message;
    };
    expect(issue(line("b", [0, 5], [-10, 5]))).toMatch(/form no angle/);
    expect(issue(line("b", [0, 5], [0, 5]))).toMatch(/form no angle|missing/);
    expect(issue(line("c", [0, 0], [1, 1]))).toMatch(/missing\/invalid line 'b'/);
  });

  it("is exported to DXF as an arc with its extension lines", () => {
    const dxf = exportDxf(measure([line("a", [0, 0], [3, 0]), slanted]));
    expect(dxf.match(/^ARC\r$/gm)).toHaveLength(1);
    expect(dxf.match(/^LINE\r$/gm)).toHaveLength(3);
    expect(dxf).toContain("45%%d");
  });
});
