import { DrawingDocument } from "@wafflecad/core";

/** The current drawing's link to its saved copy in the active store (the account's projects, or this browser's), if any. */
export interface CloudBinding {
  id: string;
  visibility: "private" | "public";
  /** False when this was opened from someone else's public share link -- saving creates a new copy instead of overwriting theirs. */
  isOwner: boolean;
}

/** A drawing together with its params text: the unit that is saved, loaded and compared for unsaved changes. */
export interface Project {
  document: DrawingDocument;
  paramsText: string;
}
