import { createSampleDocument, SAMPLE_PARAMS_TEXT } from "../dist/index.js";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const sample = (name) => fileURLToPath(new URL(`../../../samples/${name}`, import.meta.url));

// The drawing the editor starts with, plus the mirror image of the whole plate, across a vertical axis mirror_gap/2
// to the right of it. The copies are computed, so they follow width, height and the holes automatically.
const doc = createSampleDocument();
const axisX = "=width + mirror_gap / 2";
doc.entities.push({
  id: "mirror1",
  kind: "mirror",
  axis: { p1: { kind: "free", x: axisX, y: 0 }, p2: { kind: "free", x: axisX, y: 1 } },
  sources: doc.entities.map((e) => e.id),
});
// Mirrored copies are named <mirror>.<source>, so they can be dimensioned like any entity.
doc.dimensions.push({ id: "dim_hole_mirrored", target: { kind: "circleDiameter", entityId: "mirror1.hole2" }, displayOffset: 10 });

const comment = `# L-bracket plate parameters -- edit these and re-open the drawing; every
# dimension in the drawing, including the mirror image, is computed from
# these, not hard-coded.
`;
const paramsText = SAMPLE_PARAMS_TEXT.replace(/^#.*\n/, comment) + "mirror_gap = 10\n";

writeFileSync(sample("l-bracket-plate.params.txt"), paramsText);
writeFileSync(sample("l-bracket-plate.wafflecad.json"), JSON.stringify({ formatVersion: 1, document: doc, paramsText }, null, 2) + "\n");
console.log("wrote samples/l-bracket-plate.params.txt and l-bracket-plate.wafflecad.json");
