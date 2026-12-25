/** Fields commit when they lose focus; this makes the focused one do so now. */
export function commitFocusedField(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

const TEXT_INPUT_TYPES = ["text", "number", "email", "search", "url", "tel", "password"];

/** Is the user in the middle of typing, so that Ctrl+Z should undo the typing rather than the last change to the drawing? */
export function hasTypingToUndo(el: EventTarget | null): boolean {
  // Formula fields say when they hold nothing typed yet (see FormulaInput).
  if (el instanceof HTMLInputElement) return TEXT_INPUT_TYPES.includes(el.type) && el.dataset.typed !== "false";
  return el instanceof HTMLTextAreaElement;
}
