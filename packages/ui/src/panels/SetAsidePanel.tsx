import React, { useState } from "react";
import { readSetAside, removeSetAside, SetAsideWork } from "../io/autosave.js";
import { useDispatch } from "../state/store.js";
import { useProjectActions } from "../state/useProjectActions.js";

/** Offers back unsaved work that was set aside when a share link was opened over it. */
export function SetAsidePanel() {
  const dispatch = useDispatch();
  const { confirmDiscard } = useProjectActions();
  const [items, setItems] = useState<SetAsideWork[]>(readSetAside);
  if (items.length === 0) return null;

  function forget(key: string) {
    removeSetAside(key);
    setItems((list) => list.filter((w) => w.key !== key));
  }

  function restore({ key, binding, document, paramsText }: SetAsideWork) {
    if (!confirmDiscard("restore your earlier work")) return;
    dispatch({ type: "LOAD_PROJECT", project: { document, paramsText }, binding, restored: true });
    forget(key);
  }

  return (
    <div className="panel set-aside-panel">
      <h3>Unsaved work</h3>
      <p className="panel-help">Kept from before you opened a shared link.</p>
      {items.map((work) => (
        <div key={work.key} className="set-aside-item">
          <span>{work.document.title?.trim() || "Untitled"}</span>
          <button onClick={() => restore(work)}>Restore</button>
          <button className="danger" onClick={() => confirm("Discard this unsaved work? This cannot be undone.") && forget(work.key)}>
            Discard
          </button>
        </div>
      ))}
    </div>
  );
}
