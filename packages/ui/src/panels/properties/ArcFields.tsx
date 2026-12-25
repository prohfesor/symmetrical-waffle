import React from "react";
import { FieldsProps, ORIGIN } from "./fields.js";
import { FormulaInput } from "./FormulaInput.js";
import { PointEditor } from "./PointEditor.js";

export function ArcFields({ entity, resolved, update }: FieldsProps<"arc">) {
  return (
    <>
      <PointEditor
        label="center"
        point={entity.center}
        resolved={resolved?.center ?? ORIGIN}
        onChange={(center) => update({ ...entity, center })}
      />
      <FormulaInput
        label="radius"
        value={entity.radius}
        resolvedValue={resolved?.radius}
        onChange={(radius) => update({ ...entity, radius })}
      />
      <FormulaInput
        label="start angle (deg)"
        value={entity.startAngle}
        resolvedValue={resolved?.startAngleDeg}
        onChange={(startAngle) => update({ ...entity, startAngle })}
      />
      <FormulaInput
        label="end angle (deg)"
        value={entity.endAngle}
        resolvedValue={resolved?.endAngleDeg}
        onChange={(endAngle) => update({ ...entity, endAngle })}
      />
    </>
  );
}
