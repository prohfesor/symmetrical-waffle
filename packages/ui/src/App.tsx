import React, { useEffect, useRef, useState } from "react";
import { Canvas } from "./canvas/Canvas.js";
import { HelpDialog } from "./dialogs/HelpDialog.js";
import { LoginDialog } from "./dialogs/LoginDialog.js";
import { PrintDialog } from "./dialogs/PrintDialog.js";
import { isDesktop } from "./io/nativeBridge.js";
import { readSetAside } from "./io/autosave.js";
import { ParamsPanel } from "./panels/ParamsPanel.js";
import { ProjectBar } from "./panels/ProjectBar.js";
import { ProjectsPanel } from "./panels/ProjectsPanel.js";
import { PropertyPanel } from "./panels/properties/PropertyPanel.js";
import { SetAsidePanel } from "./panels/SetAsidePanel.js";
import { SidePanel } from "./panels/SidePanel.js";
import { Toolbar } from "./panels/Toolbar.js";
import { isDialogOpen, isDirty } from "./state/reducer.js";
import { commitFocusedField, hasTypingToUndo } from "./util/focus.js";
import { useAppState, useDispatch, useResolvedDrawing } from "./state/store.js";
import { useProjectActions } from "./state/useProjectActions.js";
import { useAutosave } from "./state/useAutosave.js";
import { useShortcuts } from "./state/useShortcuts.js";
import { useStartup } from "./state/useStartup.js";
import { useUndo } from "./state/useUndo.js";

/** Wires the desktop shell's native menu to the same actions as the toolbar. */
function useNativeMenu(actions: ReturnType<typeof useProjectActions>): void {
  const dispatch = useDispatch();
  const history = useUndo();
  const dialogOpen = isDialogOpen(useAppState());
  const latest = useRef({ actions, dialogOpen });
  latest.current = { actions, dialogOpen };
  useEffect(() => {
    if (!window.wafflecadNative) return;
    function perform(action: string) {
      const { actions } = latest.current;
      if (action === "new") actions.newProject();
      else if (action === "open") void actions.openFile();
      else if (action === "save") void actions.saveFile();
      else if (action === "exportDxf") void actions.exportDxf();
      else if (action === "print") dispatch({ type: "SET_PRINT_DIALOG", open: true });
    }
    return window.wafflecadNative.onMenuAction((action) => {
      if (action === "undo" || action === "redo") {
        // Same choice as for the keyboard (see useShortcuts): a field being typed in undoes its own typing.
        if (hasTypingToUndo(document.activeElement)) document.execCommand(action);
        else if (!latest.current.dialogOpen) history[action]();
        return;
      }
      // A menu shortcut leaves the focus where it is, so commit a half-typed field first and act on the result.
      commitFocusedField();
      setTimeout(() => perform(action));
    });
  }, [dispatch, history]);
}

export function App() {
  const state = useAppState();
  const dispatch = useDispatch();
  const { drawing, paramIssues } = useResolvedDrawing();
  const actions = useProjectActions();

  const sharedLoadError = useStartup();
  useAutosave();
  useShortcuts();
  useNativeMenu(actions);

  // Leaving a field ends the undo step that typing in it made up.
  useEffect(() => {
    const endEdit = () => dispatch({ type: "END_EDIT" });
    window.addEventListener("focusout", endEdit);
    return () => window.removeEventListener("focusout", endEdit);
  }, [dispatch]);

  // Closing with unsaved work asks first: the browser does it from beforeunload, the desktop shell from its own dialog.
  const dirty = isDirty(state);
  useEffect(() => {
    if (isDesktop()) {
      window.wafflecadNative!.setDirty(dirty);
      return;
    }
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const issueCount = drawing.issues.length + (sharedLoadError ? 1 : 0);
  const [hasSetAside] = useState(() => readSetAside().length > 0);

  return (
    <div className="app">
      <Toolbar
        onNew={actions.newProject}
        onSave={actions.saveFile}
        onOpen={actions.openFile}
        onExportDxf={actions.exportDxf}
        onOpenPrint={() => dispatch({ type: "SET_PRINT_DIALOG", open: true })}
      />
      <ProjectBar />
      <div className="app-body">
        <ProjectsPanel />
        <SidePanel side="left" title="Parameters" problems={paramIssues.length} startOpen={hasSetAside}>
          <SetAsidePanel />
          <ParamsPanel />
        </SidePanel>
        <Canvas />
        <SidePanel side="right" title="Properties" problems={issueCount}>
          <PropertyPanel />
          {issueCount > 0 && (
            <div className="panel issues-panel">
              <h3>Issues</h3>
              <ul className="issue-list">
                {sharedLoadError && <li>Could not open the link: {sharedLoadError}</li>}
                {drawing.issues.map((issue, i) => (
                  <li key={`e${i}`}>
                    {issue.entityId ? `${issue.entityId}: ` : issue.dimensionId ? `${issue.dimensionId}: ` : ""}
                    {issue.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SidePanel>
      </div>
      {state.printDialogOpen && <PrintDialog />}
      {state.loginDialogOpen && <LoginDialog />}
      {state.helpDialogOpen && <HelpDialog />}
    </div>
  );
}
