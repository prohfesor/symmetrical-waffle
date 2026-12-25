import React from "react";
import { clearAutosave, readAutosaveText } from "./io/autosave.js";
import { saveRecoveryFile } from "./io/fileIo.js";
import { errorMessage } from "./util/errors.js";

/** The last resort when the editor itself fails: says so and gets the user's work out, instead of a blank page. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: unknown }> {
  state: { error: unknown } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error("Unknown error") };
  }

  private startFresh = () => {
    if (!confirm("Start with an empty editor? Unsaved work that isn't in a file will be lost.")) return;
    clearAutosave();
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    window.location.reload();
  };

  render() {
    if (this.state.error === null) return this.props.children;
    const work = readAutosaveText();
    return (
      <div className="crash-screen" role="alert">
        <h1>Something went wrong</h1>
        <p>The editor ran into an error it could not recover from: {errorMessage(this.state.error)}</p>
        <div className="modal-actions">
          {work !== null && <button onClick={() => void saveRecoveryFile(work)}>Save unsaved work to a file</button>}
          <button onClick={this.startFresh}>Start fresh</button>
          <button className="primary" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </div>
    );
  }
}
