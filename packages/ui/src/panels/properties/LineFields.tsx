import React from "react";
import { FieldsProps, ORIGIN } from "./fields.js";
import { FormulaInput } from "./FormulaInput.js";
import { PointEditor } from "./PointEditor.js";

export function LineFields({ entity, resolved, update }: FieldsProps<"line">) {
  return (
    <>
      <PointEditor label="p1" point={entity.p1} resolved={resolved?.p1 ?? ORIGIN} onChange={(p1) => update({ ...entity, p1 })} />
      <label className="mode-select">
        <span>Mode</span>
        <select
          value={entity.mode}
          onChange={(e) => {
            const mode = e.target.value as "twoPoint" | "polar";
            if (mode === "polar") {
              update({ ...entity, mode, length: resolved?.length ?? 10, angle: resolved?.angleDeg ?? 0 });
            } else {
              update({ ...entity, mode, p2: entity.p2 ?? { kind: "free", x: resolved?.p2.x ?? 10, y: resolved?.p2.y ?? 0 } });
            }
          }}
        >
          <option value="twoPoint">Two points</option>
          <option value="polar">Length + angle</option>
        </select>
      </label>
      {entity.mode === "twoPoint" ? (
        <PointEditor
          label="p2"
          point={entity.p2 ?? { kind: "free", x: 0, y: 0 }}
          resolved={resolved?.p2 ?? ORIGIN}
          onChange={(p2) => update({ ...entity, p2 })}
        />
      ) : (
        <>
          <FormulaInput
            label="length"
            value={entity.length ?? 0}
            resolvedValue={resolved?.length}
            onChange={(length) => update({ ...entity, length })}
          />
          <FormulaInput
            label="angle (deg)"
            value={entity.angle ?? 0}
            resolvedValue={resolved?.angleDeg}
            onChange={(angle) => update({ ...entity, angle })}
          />
        </>
      )}
    </>
  );
}
