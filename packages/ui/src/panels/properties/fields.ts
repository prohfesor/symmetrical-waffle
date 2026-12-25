import { Entity, ResolvedEntity, Vec2 } from "@wafflecad/core";

export interface FieldsProps<K extends Entity["kind"]> {
  entity: Extract<Entity, { kind: K }>;
  /** The computed geometry; missing if the entity can't be resolved (or, like a mirror, has none of its own). */
  resolved?: Extract<ResolvedEntity, { kind: K }>;
  update: (next: Entity) => void;
}

/** Stands in for a point that could not be resolved. */
export const ORIGIN: Vec2 = { x: 0, y: 0 };
