import React from "react";
import { FieldsProps, ORIGIN } from "./fields.js";
import { FormulaInput } from "./FormulaInput.js";
import { PointEditor } from "./PointEditor.js";

export function RectangleFields({ entity, resolved, update }: FieldsProps<"rectangle">) {
  return (
    <>
      <PointEditor
        label="corner"
        point={entity.corner}
        resolved={resolved?.corners[0] ?? ORIGIN}
        onChange={(corner) => update({ ...entity, corner })}
      />
      <FormulaInput label="width" value={entity.width} resolvedValue={resolved?.width} onChange={(width) => update({ ...entity, width })} />
      <FormulaInput
        label="height"
        value={entity.height}
        resolvedValue={resolved?.height}
        onChange={(height) => update({ ...entity, height })}
      />
      <FormulaInput
        label="rotation (deg)"
        value={entity.rotation ?? 0}
        resolvedValue={resolved?.rotationDeg}
        onChange={(rotation) => update({ ...entity, rotation })}
      />
    </>
  );
}
