import React from "react";
import { useResolvedDrawing } from "../../state/store.js";
import { withAxisDirection } from "../../tools/mirror.js";
import { FieldsProps, ORIGIN } from "./fields.js";
import { PointEditor } from "./PointEditor.js";

export function MirrorFields({ entity, update }: FieldsProps<"mirror">) {
  const { drawing } = useResolvedDrawing();
  const axis = drawing.axes.find((a) => a.id === entity.id);
  return (
    <>
      <p className="panel-help">
        Mirrors the entities below across the axis through the two points. Use formulas to tie the axis to parameters, e.g.{" "}
        <code>=width / 2</code>.
      </p>
      <PointEditor
        label="axis p1"
        point={entity.axis.p1}
        resolved={axis?.p1 ?? ORIGIN}
        onChange={(p1) => update({ ...entity, axis: { ...entity.axis, p1 } })}
      />
      <PointEditor
        label="axis p2"
        point={entity.axis.p2}
        resolved={axis?.p2 ?? ORIGIN}
        onChange={(p2) => update({ ...entity, axis: { ...entity.axis, p2 } })}
      />
      <div className="button-row">
        <button
          title="Make the axis vertical, through axis p1"
          onClick={() => update(withAxisDirection(entity, "vertical", axis?.p1 ?? ORIGIN))}
        >
          Vertical
        </button>
        <button
          title="Make the axis horizontal, through axis p1"
          onClick={() => update(withAxisDirection(entity, "horizontal", axis?.p1 ?? ORIGIN))}
        >
          Horizontal
        </button>
      </div>
      <fieldset className="segment-editor">
        <legend>Mirrored entities</legend>
        {entity.sources.length === 0 && <p className="panel-help">Nothing to mirror.</p>}
        <ul className="issue-list neutral">
          {entity.sources.map((id) => (
            <li key={id}>
              <code>{id}</code>{" "}
              <button
                className="icon-button"
                title="Stop mirroring this"
                aria-label={`Stop mirroring ${id}`}
                onClick={() => update({ ...entity, sources: entity.sources.filter((s) => s !== id) })}
              >
                &times;
              </button>
            </li>
          ))}
        </ul>
      </fieldset>
    </>
  );
}
