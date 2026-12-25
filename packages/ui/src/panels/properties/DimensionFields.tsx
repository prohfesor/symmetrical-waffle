import { Dimension } from "@wafflecad/core";
import React from "react";
import { useDispatch } from "../../state/store.js";

export function DimensionFields({ dimension }: { dimension: Dimension }) {
  const dispatch = useDispatch();
  function update(next: Dimension) {
    dispatch({ type: "UPDATE_DIMENSION", id: dimension.id, dimension: next });
  }
  return (
    <>
      <p className="panel-help">Target: {describeTarget(dimension)}</p>
      <label className="formula-field">
        <span>display offset</span>
        <input
          type="number"
          value={dimension.displayOffset}
          onChange={(e) => update({ ...dimension, displayOffset: Number(e.target.value) })}
        />
      </label>
      <label className="formula-field">
        <span>precision</span>
        <input
          type="number"
          min={0}
          max={6}
          value={dimension.precision ?? 2}
          onChange={(e) => update({ ...dimension, precision: Number(e.target.value) })}
        />
      </label>
    </>
  );
}

function describeTarget(d: Dimension): string {
  const t = d.target;
  switch (t.kind) {
    case "lineLength":
      return `length of ${t.entityId}`;
    case "circleRadius":
      return `radius of ${t.entityId}`;
    case "circleDiameter":
      return `diameter of ${t.entityId}`;
    case "arcRadius":
      return `radius of ${t.entityId}`;
    case "arcAngle":
      return `included angle of ${t.entityId}`;
    case "lineAngle":
      return `angle between ${t.line1} and ${t.line2}`;
    case "pointDistance":
      return `distance ${t.from} to ${t.to}`;
  }
}
