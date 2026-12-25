import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App.js";
import { ErrorBoundary } from "./ErrorBoundary.js";
import { AppStateProvider } from "./state/store.js";
import { setAsideAutosave } from "./io/autosave.js";
import { isShareLink } from "./state/useStartup.js";
import "./styles/index.css";

// The linked drawing takes over the editor (and the autosave slot), so first put unsaved work from last time somewhere safe.
if (isShareLink(window.location.hash)) setAsideAutosave();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <AppStateProvider>
        <App />
      </AppStateProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
