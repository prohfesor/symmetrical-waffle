import React from "react";
import { useAppState, useDispatch } from "../state/store.js";
import { useUndo } from "../state/useUndo.js";
import { ALL_TOOLS, DIMENSION_TOOLS, ToolInfo, TOOLS } from "../tools/types.js";

export interface ToolbarProps {
  onNew: () => void;
  onSave: () => void;
  onOpen: () => void;
  onExportDxf: () => void;
  onOpenPrint: () => void;
}

function ToolButtons({ tools }: { tools: ToolInfo[] }) {
  const { tool } = useAppState();
  const dispatch = useDispatch();
  return tools.map((t) => (
    <button
      key={t.id}
      className={t.id === tool ? "active" : ""}
      aria-pressed={t.id === tool}
      title={`${t.hint} (shortcut: ${t.shortcut})`}
      onClick={() => dispatch({ type: "SET_TOOL", tool: t.id })}
    >
      {t.label} <span className="shortcut-hint">{t.shortcut}</span>
    </button>
  ));
}

export function Toolbar({ onNew, onSave, onOpen, onExportDxf, onOpenPrint }: ToolbarProps) {
  const state = useAppState();
  const dispatch = useDispatch();
  const history = useUndo();
  const { hint } = ALL_TOOLS.find((t) => t.id === state.tool)!;

  return (
    <div className="toolbar">
      <div className="toolbar-row">
        <div className="toolbar-group">
          <button onClick={onNew}>New</button>
          <button title="Open a local .wafflecad.json project file" onClick={onOpen}>
            Open File...
          </button>
          <button title="Save to a local .wafflecad.json project file (not your account -- see Save to Cloud)" onClick={onSave}>
            Save File
          </button>
          <button onClick={onExportDxf}>Export DXF</button>
          <button onClick={onOpenPrint}>Print / Export PDF...</button>
        </div>
        <div className="toolbar-group">
          <button disabled={state.history.past.length === 0} title="Undo (Ctrl+Z)" onClick={history.undo}>
            Undo
          </button>
          <button disabled={state.history.future.length === 0} title="Redo (Ctrl+Shift+Z or Ctrl+Y)" onClick={history.redo}>
            Redo
          </button>
        </div>
        <div className="toolbar-group">
          <ToolButtons tools={TOOLS} />
        </div>
      </div>
      {/* The hint stays on one line, so switching tools never changes the toolbar's height (which would shift the canvas). */}
      <div className="toolbar-row toolbar-footer">
        <div className="toolbar-group" role="group" aria-label="Dimensions">
          <span className="toolbar-label">Dimension:</span>
          <ToolButtons tools={DIMENSION_TOOLS} />
        </div>
        <div className="toolbar-hint" title={hint}>
          {hint}
        </div>
        <div className="toolbar-group toolbar-end">
          <button
            className={state.objectSnap ? "active" : ""}
            aria-pressed={state.objectSnap}
            title="Snap new points onto existing geometry (endpoints, centers, ...)"
            onClick={() => dispatch({ type: "TOGGLE_OBJECT_SNAP" })}
          >
            Object Snap <span className="shortcut-hint">F3</span>
          </button>
          <button
            className={state.gridSnap ? "active" : ""}
            aria-pressed={state.gridSnap}
            title="Snap new points to the nearest 1mm grid intersection"
            onClick={() => dispatch({ type: "TOGGLE_GRID_SNAP" })}
          >
            Grid Snap <span className="shortcut-hint">F9</span>
          </button>
          <button
            className="help-btn"
            title="About / Help"
            aria-label="About / Help"
            onClick={() => dispatch({ type: "SET_HELP_DIALOG", open: true })}
          >
            ?
          </button>
        </div>
      </div>
    </div>
  );
}
