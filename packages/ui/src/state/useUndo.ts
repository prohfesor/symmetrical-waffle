import { useLayoutEffect, useMemo } from "react";
import { commitFocusedField } from "../util/focus.js";
import { useDispatch } from "./store.js";

/** Undoes the last click of a half-drawn shape; false if nothing is being drawn. Set by the canvas, which owns that state. */
let undoClick: () => boolean = () => false;

/** Lets the canvas take an undo first while a shape is being drawn. */
export function useUndoClick(handler: () => boolean): void {
  useLayoutEffect(() => {
    undoClick = handler;
    return () => {
      undoClick = () => false;
    };
  });
}

/** Undo and redo, shared by the toolbar, the keyboard and the desktop app's menu. */
export function useUndo() {
  const dispatch = useDispatch();
  return useMemo(
    () => ({
      undo() {
        if (undoClick()) return;
        commitFocusedField();
        dispatch({ type: "UNDO" });
      },
      redo() {
        commitFocusedField();
        dispatch({ type: "REDO" });
      },
    }),
    [dispatch],
  );
}
