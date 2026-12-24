import type { Formula } from "@wafflecad/core";

/** How a field's value is shown for editing: numbers as they are, formulas always with their leading "=". */
export function toEditText(v: Formula): string {
  return typeof v === "number" ? String(v) : v.startsWith("=") ? v : `=${v}`;
}

/** The value typed into a field: a number, or else a formula. An emptied field means 0. */
export function parseEditText(raw: string): Formula {
  const text = raw.trim();
  if (text.startsWith("=")) return text;
  if (text === "") return 0;
  const n = Number(text);
  return Number.isFinite(n) ? n : `=${text}`;
}

/** The new value if `text` really changes `current`, or null if it says the same thing (so there is nothing to commit). */
export function editedValue(text: string, current: Formula): Formula | null {
  const next = parseEditText(text);
  return toEditText(next) === toEditText(current) ? null : next;
}
