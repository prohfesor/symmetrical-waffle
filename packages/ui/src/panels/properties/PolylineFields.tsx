import { PolySegment } from "@wafflecad/core";
import React from "react";
import { FieldsProps, ORIGIN } from "./fields.js";
import { FormulaInput } from "./FormulaInput.js";
import { PointEditor } from "./PointEditor.js";

export function PolylineFields({ entity, resolved, update }: FieldsProps<"polyline">) {
  return (
    <>
      <PointEditor
        label="start"
        point={entity.start}
        resolved={resolved?.points[0] ?? ORIGIN}
        onChange={(start) => update({ ...entity, start })}
      />
      <label className="checkbox-field">
        <input type="checkbox" checked={entity.closed} onChange={(e) => update({ ...entity, closed: e.target.checked })} />
        <span>Closed</span>
      </label>
      {entity.segments.map((seg, i) => (
        <SegmentEditor
          key={i}
          index={i}
          segment={seg}
          onChange={(next) => {
            const segments = [...entity.segments];
            segments[i] = next;
            update({ ...entity, segments });
          }}
        />
      ))}
    </>
  );
}

function SegmentEditor({ index, segment, onChange }: { index: number; segment: PolySegment; onChange: (s: PolySegment) => void }) {
  return (
    <fieldset className="segment-editor">
      <legend>Segment {index + 1}</legend>
      <label className="mode-select">
        <span>Mode</span>
        <select
          value={segment.kind}
          onChange={(e) => {
            if (e.target.value === "polar") onChange({ kind: "polar", length: 10, angle: 0 });
            else onChange({ kind: "relative", dx: 10, dy: 0 });
          }}
        >
          <option value="relative">dx, dy</option>
          <option value="polar">length, angle</option>
        </select>
      </label>
      {segment.kind === "polar" ? (
        <>
          <FormulaInput
            label="length"
            value={segment.length}
            onChange={(length) => onChange({ kind: "polar", length, angle: segment.angle })}
          />
          <FormulaInput
            label="angle (deg)"
            value={segment.angle}
            onChange={(angle) => onChange({ kind: "polar", length: segment.length, angle })}
          />
        </>
      ) : (
        <>
          <FormulaInput label="dx" value={segment.dx} onChange={(dx) => onChange({ kind: "relative", dx, dy: segment.dy })} />
          <FormulaInput label="dy" value={segment.dy} onChange={(dy) => onChange({ kind: "relative", dx: segment.dx, dy })} />
        </>
      )}
    </fieldset>
  );
}
