import React from "react";
import { useAppState, useDispatch, useResolvedDrawing } from "../../state/store.js";
import { DimensionFields } from "./DimensionFields.js";
import { EntityFields } from "./EntityFields.js";

export function PropertyPanel() {
  const state = useAppState();
  const dispatch = useDispatch();
  const { drawing } = useResolvedDrawing();

  if (!state.selection) {
    return (
      <div className="panel property-panel">
        <h3>Properties</h3>
        <p className="panel-help">Select an entity or dimension to edit its parametric fields.</p>
      </div>
    );
  }

  if (state.selection.kind === "entity") {
    const entity = state.document.entities.find((e) => e.id === state.selection!.id);
    if (!entity) return null;
    return (
      <div className="panel property-panel">
        <h3>
          {entity.kind} -- {entity.id}
        </h3>
        {/* Keyed, so a half-typed value can never carry over to the next selected entity. */}
        <EntityFields key={entity.id} entity={entity} />
        <button className="danger" onClick={() => dispatch({ type: "REMOVE_ENTITY", id: entity.id })}>
          Delete
        </button>
      </div>
    );
  }

  const dimension = state.document.dimensions.find((d) => d.id === state.selection!.id);
  if (!dimension) return null;
  const resolvedDim = drawing.dimensions.find((d) => d.id === dimension.id);
  return (
    <div className="panel property-panel">
      <h3>dimension -- {dimension.id}</h3>
      {resolvedDim && <p className="resolved-hint">value = {resolvedDim.text}</p>}
      <DimensionFields key={dimension.id} dimension={dimension} />
      <button className="danger" onClick={() => dispatch({ type: "REMOVE_DIMENSION", id: dimension.id })}>
        Delete
      </button>
    </div>
  );
}
