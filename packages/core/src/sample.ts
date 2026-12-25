import { createEmptyDocument, DrawingDocument, makeRef } from "./geom/index.js";

/** The plate a new user finds in the editor; samples/ holds a larger version of it (scripts/gen-sample.mjs). */
export function createSampleDocument(): DrawingDocument {
  const doc = createEmptyDocument();
  doc.title = "L-Bracket Plate";
  doc.entities = [
    {
      id: "rect1",
      kind: "rectangle",
      corner: { kind: "free", x: 0, y: 0 },
      width: "=width",
      height: "=height",
    },
    {
      id: "hole1",
      kind: "circle",
      center: { kind: "free", x: "=hole_margin", y: "=hole_margin" },
      radius: "=hole_d / 2",
    },
    {
      id: "hole2",
      kind: "circle",
      center: { kind: "free", x: "=width - hole_margin", y: "=hole_margin" },
      radius: "=hole_d / 2",
    },
  ];
  doc.dimensions = [
    {
      id: "dim_w",
      target: { kind: "pointDistance", from: makeRef("rect1", "corner0"), to: makeRef("rect1", "corner1") },
      displayOffset: -15,
    },
    {
      id: "dim_h",
      target: { kind: "pointDistance", from: makeRef("rect1", "corner0"), to: makeRef("rect1", "corner3") },
      displayOffset: 15,
    },
    { id: "dim_hole", target: { kind: "circleDiameter", entityId: "hole1" }, displayOffset: 10 },
  ];
  return doc;
}

export const SAMPLE_PARAMS_TEXT = `# L-bracket plate parameters -- edit these and the drawing updates live.
width = 120
height = 80
hole_d = 8
hole_margin = 15
`;
