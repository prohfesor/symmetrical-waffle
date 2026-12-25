import { generateId } from "@wafflecad/core";
import type { CloudBinding, Project } from "../state/reducer.js";
import { normalizeDocument } from "./projectFile.js";

/**
 * The working copy is kept in localStorage while it has unsaved changes, so a reload,
 * a crash or the sign-in redirect doesn't lose the work. It is cleared once the project is saved.
 */
const KEY = "wafflecad:autosave";

export interface Autosaved extends Project {
  binding: CloudBinding | null;
}

export function writeAutosave(project: Project, binding: CloudBinding | null): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ document: project.document, paramsText: project.paramsText, binding }));
  } catch {
    // Storage unavailable or full (private browsing, quota): autosave is best-effort.
  }
}

export function clearAutosave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}

/** The autosaved working copy exactly as stored (it is a readable project file), for rescuing it after a crash. */
export function readAutosaveText(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function parseAutosaved(data: { document?: unknown; paramsText?: unknown; binding?: CloudBinding | null }): Autosaved {
  return {
    document: normalizeDocument(data.document),
    paramsText: typeof data.paramsText === "string" ? data.paramsText : "",
    binding: data.binding ?? null,
  };
}

/** The autosaved working copy, if there is a usable one. A corrupt entry is discarded. */
export function readAutosave(): Autosaved | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw === null ? null : parseAutosaved(JSON.parse(raw));
  } catch {
    clearAutosave();
    return null;
  }
}

/**
 * Unsaved work that was set aside because a share link was opened over it. It has its own
 * storage: the autosave slot is about to be reused for edits to the shared drawing.
 */
const SET_ASIDE_KEY = "wafflecad:set-aside";

export interface SetAsideWork extends Autosaved {
  key: string;
}

export function readSetAside(): SetAsideWork[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SET_ASIDE_KEY) ?? "[]") as SetAsideWork[];
    return raw.flatMap((item) => {
      try {
        return [{ ...parseAutosaved(item), key: item.key }];
      } catch {
        return []; // one damaged entry must not hide the others
      }
    });
  } catch {
    return [];
  }
}

/** Moves the autosaved working copy (if any) out of the way. If it can't be stored, it stays where it is. */
export function setAsideAutosave(): void {
  const work = readAutosave();
  if (!work) return;
  try {
    localStorage.setItem(SET_ASIDE_KEY, JSON.stringify([...readSetAside(), { ...work, key: generateId("work") }]));
    clearAutosave();
  } catch {
    /* storage full or unavailable */
  }
}

export function removeSetAside(key: string): void {
  try {
    localStorage.setItem(SET_ASIDE_KEY, JSON.stringify(readSetAside().filter((w) => w.key !== key)));
  } catch {
    /* storage unavailable: nothing was kept there either */
  }
}
