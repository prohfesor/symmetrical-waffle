import { Entity } from "@wafflecad/core";
import React from "react";
import { useDispatch, useResolvedDrawing } from "../../state/store.js";
import { ArcFields } from "./ArcFields.js";
import { CircleFields } from "./CircleFields.js";
import { LineFields } from "./LineFields.js";
import { MirrorFields } from "./MirrorFields.js";
import { PolylineFields } from "./PolylineFields.js";
import { RectangleFields } from "./RectangleFields.js";

/** The fields of one entity, by its kind. */
export function EntityFields({ entity }: { entity: Entity }) {
  const dispatch = useDispatch();
  const { drawing } = useResolvedDrawing();
  const resolved = drawing.entities.find((e) => e.id === entity.id);

  function update(next: Entity) {
    dispatch({ type: "UPDATE_ENTITY", id: entity.id, entity: next });
  }

  switch (entity.kind) {
    case "line":
      return <LineFields entity={entity} resolved={resolved?.kind === "line" ? resolved : undefined} update={update} />;
    case "circle":
      return <CircleFields entity={entity} resolved={resolved?.kind === "circle" ? resolved : undefined} update={update} />;
    case "arc":
      return <ArcFields entity={entity} resolved={resolved?.kind === "arc" ? resolved : undefined} update={update} />;
    case "rectangle":
      return <RectangleFields entity={entity} resolved={resolved?.kind === "rectangle" ? resolved : undefined} update={update} />;
    case "polyline":
      return <PolylineFields entity={entity} resolved={resolved?.kind === "polyline" ? resolved : undefined} update={update} />;
    case "mirror":
      return <MirrorFields entity={entity} update={update} />;
  }
}
