export type ToolId =
  | "select"
  | "line"
  | "circle"
  | "rectangle"
  | "arc"
  | "polyline"
  | "mirror"
  | "dim-linear"
  | "dim-distance"
  | "dim-radius"
  | "dim-diameter"
  | "dim-angle";

export interface ToolInfo {
  id: ToolId;
  label: string;
  hint: string;
  /** Single-key shortcut (no modifier) that activates this tool. */
  shortcut: string;
}

// Panning has no dedicated tool/button: middle-click-drag, right-click-drag,
// and Space+drag all pan regardless of which tool is active (see Canvas.tsx),
// which covers mouse and trackpad users without needing a mode to switch out of.
export const TOOLS: ToolInfo[] = [
  {
    id: "select",
    label: "Select",
    hint: "Click an entity to select it. Drag a free point to move it. Space+drag pans, scrolling zooms.",
    shortcut: "S",
  },
  { id: "line", label: "Line", hint: "Click a start point, then an end point. Shift keeps to 15\u00b0 steps.", shortcut: "L" },
  { id: "circle", label: "Circle", hint: "Click the center, then a point on the radius.", shortcut: "C" },
  { id: "rectangle", label: "Rectangle", hint: "Click one corner, then the opposite corner.", shortcut: "R" },
  {
    id: "arc",
    label: "Arc",
    hint: "Click the center, then the start point, then the end point. Shift keeps to 15\u00b0 steps.",
    shortcut: "A",
  },
  {
    id: "polyline",
    label: "Polyline",
    hint: "Click each vertex. Double-click or Enter finishes, Esc cancels. Shift keeps to 15\u00b0 steps.",
    shortcut: "P",
  },
  {
    id: "mirror",
    label: "Mirror",
    hint: "Click the entities to mirror (click again to un-pick), press Enter, then click two points for the axis.",
    shortcut: "M",
  },
];

/** The tools that add dimensions, shown as a group of their own. */
export const DIMENSION_TOOLS: ToolInfo[] = [
  { id: "dim-linear", label: "Length", hint: "Click a line, then click to place the dimension line.", shortcut: "D" },
  {
    id: "dim-distance",
    label: "Distance",
    hint: "Click two points of the drawing (corners, centers, ends), then click to place the dimension line.",
    shortcut: "T",
  },
  { id: "dim-radius", label: "Radius", hint: "Click a circle or arc, then click to place the leader.", shortcut: "K" },
  { id: "dim-diameter", label: "Diameter", hint: "Click a circle, then click to place the leader.", shortcut: "O" },
  {
    id: "dim-angle",
    label: "Angle",
    hint: "Click an arc, or two lines that aren't parallel, then click to place the angle.",
    shortcut: "G",
  },
];

export const ALL_TOOLS: ToolInfo[] = [...TOOLS, ...DIMENSION_TOOLS];

export const TOOL_SHORTCUTS: Record<string, ToolId> = Object.fromEntries(ALL_TOOLS.map((t) => [t.shortcut, t.id]));
