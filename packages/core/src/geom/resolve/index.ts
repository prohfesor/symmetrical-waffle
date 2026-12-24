import { computeBounds } from "../bounds.js";
import { ResolvedDimension, ResolvedDrawing, ResolvedEntity, ResolveIssue } from "../resolved-types.js";
import { DrawingDocument } from "../types.js";
import { dimensionProblem, entityProblem } from "../validate.js";
import { resolveDimension } from "./dimensions.js";
import { EntityResolver, ParamScope } from "./entities.js";
import { orderEntities } from "./order.js";

export type { ParamScope } from "./entities.js";

/**
 * Resolves a document's formulas, anchors and dimensions into absolute
 * geometry. Never throws: problems are reported in `issues` and the affected
 * entity/dimension is left out, so one bad formula doesn't blank the drawing.
 * Entities come back in document order (which is also draw order).
 */
export function resolveDocument(doc: DrawingDocument, params: ParamScope): ResolvedDrawing {
  const resolver = new EntityResolver(params);
  const structuralIssues: ResolveIssue[] = [];
  const wellFormed = doc.entities.filter((entity) => {
    const problem = entityProblem(entity);
    if (problem) structuralIssues.push({ message: problem });
    return !problem;
  });
  const { order, cyclic, duplicateIds } = orderEntities(wellFormed);

  structuralIssues.push(
    ...duplicateIds.map((id) => ({ entityId: id, message: `Entity id '${id}' is used more than once; only the first is drawn` })),
    ...cyclic.map((e) => ({ entityId: e.id, message: `Entity '${e.id}' is part of a circular anchor reference` })),
  );

  order.forEach((entity) => resolver.resolve(entity));

  const entities: ResolvedEntity[] = [];
  const emitted = new Set<string>();
  for (const { id } of wellFormed) {
    if (emitted.has(id)) continue;
    emitted.add(id);
    // A mirror stands in for its copies at its own position in the draw order.
    const resolved = resolver.mirrorOutputs.get(id) ?? [resolver.entities.get(id)].filter((e): e is ResolvedEntity => !!e);
    entities.push(...resolved);
  }

  const dimensions: ResolvedDimension[] = [];
  for (const dim of doc.dimensions) {
    const problem = dimensionProblem(dim);
    if (problem) {
      resolver.report({ message: problem });
      continue;
    }
    try {
      const resolved = resolveDimension(dim, resolver);
      if (resolved) dimensions.push(resolved);
    } catch (err) {
      resolver.report({ dimensionId: dim.id, message: err instanceof Error ? err.message : String(err) });
    }
  }

  return {
    entities,
    dimensions,
    axes: wellFormed.flatMap((e) => resolver.axes.filter((a) => a.id === e.id)),
    namedPoints: resolver.namedPoints,
    issues: [...structuralIssues, ...resolver.issues],
    bounds: computeBounds(entities, dimensions),
  };
}
