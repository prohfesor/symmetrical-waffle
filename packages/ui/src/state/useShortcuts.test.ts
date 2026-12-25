import { describe, expect, it } from "vitest";
import { undoShortcut } from "./useShortcuts.js";

const press = (
  key: string,
  code: string,
  mods: Partial<Record<"ctrlKey" | "metaKey" | "altKey" | "shiftKey", boolean>> = { ctrlKey: true },
) => undoShortcut({ key, code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...mods });

describe("undoShortcut", () => {
  it("knows the usual combinations", () => {
    expect(press("z", "KeyZ")).toBe("undo");
    expect(press("z", "KeyZ", { metaKey: true })).toBe("undo");
    expect(press("Z", "KeyZ", { ctrlKey: true, shiftKey: true })).toBe("redo");
    expect(press("y", "KeyY")).toBe("redo");
    expect(press("z", "KeyZ", {})).toBeNull();
    expect(press("z", "KeyZ", { ctrlKey: true, altKey: true })).toBeNull();
  });

  it("works on other layouts", () => {
    expect(press("я", "KeyZ")).toBe("undo"); // Ukrainian
    expect(press("z", "KeyY")).toBe("undo"); // German: Z and Y are swapped
    expect(press("y", "KeyZ")).toBe("redo");
  });
});
