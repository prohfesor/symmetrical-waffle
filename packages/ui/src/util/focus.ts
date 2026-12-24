/** Fields commit when they lose focus; this makes the focused one do so now. */
export function commitFocusedField(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
