import React, { useState } from "react";
import { devLoginUrl, googleLoginUrl } from "../io/cloudApi.js";
import { useAppState, useDispatch } from "../state/store.js";
import { Modal } from "./Modal.js";

export function LoginDialog() {
  const state = useAppState();
  const dispatch = useDispatch();
  const [email, setEmail] = useState("dev@example.com");
  const [name, setName] = useState("Dev User");

  const close = () => dispatch({ type: "SET_LOGIN_DIALOG", open: false });

  // Signing in is a full-page redirect; unsaved work survives it through the autosave.
  function goToLogin(url: string) {
    window.location.href = url;
  }

  return (
    <Modal title="Sign in" onClose={close}>
      <p className="panel-help">Sign in to save drawings to your account and share them.</p>
      {state.cloudLoginMode === "dev" ? (
        <>
          <p className="panel-help">
            <strong>Google sign-in isn't configured on this server yet</strong> -- using a development-only stub login instead. See
            docs/deployment.md for how to add real Google OAuth credentials.
          </p>
          <label className="formula-field">
            <span>Email</span>
            <input value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="formula-field">
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="modal-actions">
            <button onClick={close}>Cancel</button>
            <button className="primary" onClick={() => goToLogin(devLoginUrl(email, name))}>
              Dev Sign In
            </button>
          </div>
        </>
      ) : state.cloudLoginMode === "none" ? (
        <>
          <p className="panel-help">
            <strong>Sign-in isn't available on this server.</strong> The administrator needs to configure Google sign-in (see
            docs/deployment.md). You can still work locally and save drawings to files.
          </p>
          <div className="modal-actions">
            <button className="primary" onClick={close}>
              Close
            </button>
          </div>
        </>
      ) : (
        <div className="modal-actions">
          <button onClick={close}>Cancel</button>
          <button className="primary" onClick={() => goToLogin(googleLoginUrl())}>
            Sign in with Google
          </button>
        </div>
      )}
    </Modal>
  );
}
