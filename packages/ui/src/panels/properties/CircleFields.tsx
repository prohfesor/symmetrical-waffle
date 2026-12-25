import React from "react";
import { FieldsProps, ORIGIN } from "./fields.js";
import { FormulaInput } from "./FormulaInput.js";
import { PointEditor } from "./PointEditor.js";

export function CircleFields({ entity, resolved, update }: FieldsProps<"circle">) {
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
    </>
  );
}
