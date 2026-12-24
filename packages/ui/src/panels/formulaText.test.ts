import { describe, expect, it } from "vitest";
import { editedValue, parseEditText, toEditText } from "./formulaText.js";

describe("formula fields", () => {
  it("shows formulas with a leading = and numbers as they are", () => {
    expect([toEditText(12.5), toEditText("=w / 2"), toEditText("w / 2")]).toEqual(["12.5", "=w / 2", "=w / 2"]);
  });

  it("reads numbers, formulas (with or without =) and an emptied field", () => {
    expect([" 12.5 ", "=w", "w / 2", "", "="].map(parseEditText)).toEqual([12.5, "=w", "=w / 2", 0, "="]);
  });

  it("REGRESSION: leaving a field without changing it is not an edit", () => {
    expect(editedValue("8", 8)).toBeNull();
    expect(editedValue("8.0", 8)).toBeNull();
    expect(editedValue("=w / 2", "w / 2")).toBeNull();
    expect(editedValue("9", 8)).toBe(9);
    expect(editedValue("=w", 8)).toBe("=w");
  });
});
