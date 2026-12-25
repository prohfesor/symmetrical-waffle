/** Steps kept for undo; older ones are forgotten. */
const LIMIT = 200;

/** The versions of a project to go back to (`past`, oldest first) and forward to again (`future`, nearest first). */
export interface History<T> {
  past: T[];
  future: T[];
  /** Edits made in a row with the same group -- one drag, one visit to a text field -- are undone together. */
  group: string | null;
}

export const EMPTY_HISTORY: History<never> = { past: [], future: [], group: null };

/** Records an edit; `before` is the project as it was. */
export function recordEdit<T>(history: History<T>, before: T, group: string | null): History<T> {
  if (group !== null && group === history.group) return { ...history, future: [] };
  return { past: [...history.past, before].slice(-LIMIT), future: [], group };
}

/** The next edit starts a step of its own, even if it is of the same group. */
export function endGroup<T>(history: History<T>): History<T> {
  return history.group === null ? history : { ...history, group: null };
}

export interface Travel<T> {
  history: History<T>;
  /** The project to show now. */
  project: T;
}

export function undo<T>({ past, future }: History<T>, current: T): Travel<T> | null {
  if (past.length === 0) return null;
  return { project: past[past.length - 1], history: { past: past.slice(0, -1), future: [current, ...future], group: null } };
}

export function redo<T>({ past, future }: History<T>, current: T): Travel<T> | null {
  if (future.length === 0) return null;
  return { project: future[0], history: { past: [...past, current], future: future.slice(1), group: null } };
}
