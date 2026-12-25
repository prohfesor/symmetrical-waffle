import { Formula } from "@wafflecad/core";
import React, { useState } from "react";
import { editedValue, toEditText } from "./formulaText.js";

export interface FormulaInputProps {
  label: string;
  value: Formula;
  resolvedValue?: number;
  onChange: (value: Formula) => void;
}

export function FormulaInput({ label, value, resolvedValue, onChange }: FormulaInputProps) {
  const [text, setText] = useState(toEditText(value));

  React.useEffect(() => {
    setText(toEditText(value));
  }, [value]);

  function commit() {
    const next = editedValue(text, value);
    if (next === null) setText(toEditText(value));
    else onChange(next);
  }

  return (
    <label className="formula-field">
      <span>{label}</span>
      <input
        value={text}
        data-typed={text !== toEditText(value)}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
      />
      {resolvedValue !== undefined && <span className="resolved-hint">= {Number(resolvedValue.toFixed(4))}</span>}
    </label>
  );
}
