import {
  CATALOGS,
  getCatalog,
  getPageNode,
  getSection,
  isSurface,
  sectionContainsCore,
  SURFACES,
} from "./catalog";
import type {
  DashboardAccessChange,
  DashboardAccessImpact,
  DashboardAccessState,
  EntityType,
  Surface,
} from "./types";
import { computeImpactFromStates, indexStates, isRawEntityEnabled, stateMapKey } from "./access";

export type DashboardAccessErrorCode =
  | "INVALID_CHANGE"
  | "DUPLICATE_CHANGE"
  | "UNKNOWN_ACCESS_KEY"
  | "SURFACE_MISMATCH"
  | "INVALID_ENTITY_TYPE"
  | "CORE_ACCESS_LOCKED";

export class DashboardAccessValidationError extends Error {
  readonly code: DashboardAccessErrorCode;
  readonly details: Record<string, unknown>;

  constructor(
    code: DashboardAccessErrorCode,
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "DashboardAccessValidationError";
    this.code = code;
    this.details = details;
  }
}

function validateShape(change: unknown, index: number): DashboardAccessChange {
  if (!change || typeof change !== "object") {
    throw new DashboardAccessValidationError(
      "INVALID_CHANGE",
      "Each change must be an object.",
      { index },
    );
  }
  const candidate = change as Record<string, unknown>;
  const { surface, entityType, entityKey, enabled } = candidate;
  if (!isSurface(surface)) {
    throw new DashboardAccessValidationError(
      "INVALID_CHANGE",
      "Change surface must be 'business' or 'customer'.",
      { index, field: "surface" },
    );
  }
  if (entityType !== "section" && entityType !== "page") {
    throw new DashboardAccessValidationError(
      "INVALID_CHANGE",
      "Change entityType must be 'section' or 'page'.",
      { index, field: "entityType" },
    );
  }
  if (typeof entityKey !== "string" || entityKey.trim().length === 0) {
    throw new DashboardAccessValidationError(
      "INVALID_CHANGE",
      "Change entityKey must be a non-empty string.",
      { index, field: "entityKey" },
    );
  }
  if (typeof enabled !== "boolean") {
    throw new DashboardAccessValidationError(
      "INVALID_CHANGE",
      "Change enabled must be a boolean.",
      { index, field: "enabled" },
    );
  }
  return {
    surface,
    entityType: entityType as EntityType,
    entityKey,
    enabled,
  };
}

function findEntityInSurface(
  surface: Surface,
  entityType: EntityType,
  entityKey: string,
): { exists: boolean; otherTypeExists?: EntityType } {
  if (entityType === "section") {
    if (getSection(surface, entityKey)) return { exists: true };
    if (getPageNode(surface, entityKey)) return { exists: false, otherTypeExists: "page" };
    return { exists: false };
  }
  if (getPageNode(surface, entityKey)) return { exists: true };
  if (getSection(surface, entityKey)) return { exists: false, otherTypeExists: "section" };
  return { exists: false };
}

function entityExistsOnOtherSurface(
  surface: Surface,
  entityType: EntityType,
  entityKey: string,
): Surface | null {
  for (const other of SURFACES) {
    if (other === surface) continue;
    const result = findEntityInSurface(other, entityType, entityKey);
    if (result.exists) return other;
  }
  return null;
}

export function validateChanges(
  changes: unknown,
): DashboardAccessChange[] {
  if (!Array.isArray(changes)) {
    throw new DashboardAccessValidationError(
      "INVALID_CHANGE",
      "changes must be an array.",
    );
  }
  const normalized: DashboardAccessChange[] = [];
  const seen = new Set<string>();

  changes.forEach((rawChange, index) => {
    const change = validateShape(rawChange, index);
    const duplicateKey = stateMapKey(change.surface, change.entityType, change.entityKey);
    if (seen.has(duplicateKey)) {
      throw new DashboardAccessValidationError(
        "DUPLICATE_CHANGE",
        "The same access key cannot appear more than once in a change set.",
        {
          surface: change.surface,
          entityType: change.entityType,
          entityKey: change.entityKey,
          ...(change.entityType === "page" ? { pageKey: change.entityKey } : {}),
        },
      );
    }
    seen.add(duplicateKey);

    const lookup = findEntityInSurface(change.surface, change.entityType, change.entityKey);
    if (!lookup.exists) {
      if (lookup.otherTypeExists) {
        throw new DashboardAccessValidationError(
          "INVALID_ENTITY_TYPE",
          `The key "${change.entityKey}" is a ${lookup.otherTypeExists}, not a ${change.entityType}.`,
          {
            surface: change.surface,
            entityType: change.entityType,
            entityKey: change.entityKey,
          },
        );
      }
      const otherSurface = entityExistsOnOtherSurface(
        change.surface,
        change.entityType,
        change.entityKey,
      );
      if (otherSurface) {
        throw new DashboardAccessValidationError(
          "SURFACE_MISMATCH",
          `The key "${change.entityKey}" does not belong to the ${change.surface} audience.`,
          {
            surface: change.surface,
            entityType: change.entityType,
            entityKey: change.entityKey,
            ownerSurface: otherSurface,
            ...(change.entityType === "page" ? { pageKey: change.entityKey } : {}),
          },
        );
      }
      throw new DashboardAccessValidationError(
        "UNKNOWN_ACCESS_KEY",
        `Unknown dashboard access key "${change.entityKey}".`,
        {
          surface: change.surface,
          entityType: change.entityType,
          entityKey: change.entityKey,
          ...(change.entityType === "page" ? { pageKey: change.entityKey } : {}),
        },
      );
    }

    if (change.entityType === "section") {
      const section = getSection(change.surface, change.entityKey);
      if (section && sectionContainsCore(section)) {
        throw new DashboardAccessValidationError(
          "CORE_ACCESS_LOCKED",
          "Sections containing always-on core pages cannot be disabled.",
          {
            surface: change.surface,
            entityType: "section",
            entityKey: change.entityKey,
            sectionKey: change.entityKey,
            reason: "SECTION_CONTAINS_CORE",
          },
        );
      }
    } else {
      const node = getPageNode(change.surface, change.entityKey);
      if (node?.page.core) {
        throw new DashboardAccessValidationError(
          "CORE_ACCESS_LOCKED",
          "Always-on core pages cannot be disabled.",
          {
            surface: change.surface,
            entityType: "page",
            entityKey: change.entityKey,
            pageKey: change.entityKey,
            reason: "CORE_PAGE",
          },
        );
      }
    }

    normalized.push(change);
  });

  return normalized;
}

export function computeRawDiff(
  currentStates: DashboardAccessState[],
  changes: DashboardAccessChange[],
): DashboardAccessChange[] {
  const stateIndex = indexStates(currentStates);
  const rawDiff: DashboardAccessChange[] = [];
  for (const change of changes) {
    const currentEnabled = isRawEntityEnabled(
      stateIndex,
      change.surface,
      change.entityType,
      change.entityKey,
    );
    if (currentEnabled !== change.enabled) {
      rawDiff.push(change);
    }
  }
  return rawDiff;
}

export function applyRawChanges(
  currentStates: DashboardAccessState[],
  changes: DashboardAccessChange[],
): DashboardAccessState[] {
  const nextByKey = new Map<string, DashboardAccessState>();
  for (const state of currentStates) {
    nextByKey.set(stateMapKey(state.surface, state.entityType, state.entityKey), {
      ...state,
    });
  }
  for (const change of changes) {
    const key = stateMapKey(change.surface, change.entityType, change.entityKey);
    nextByKey.set(key, {
      surface: change.surface,
      entityType: change.entityType,
      entityKey: change.entityKey,
      enabled: change.enabled,
    });
  }
  return Array.from(nextByKey.values());
}

export function applyChanges(
  currentStates: DashboardAccessState[],
  changes: DashboardAccessChange[],
): DashboardAccessState[] {
  return applyRawChanges(currentStates, computeRawDiff(currentStates, changes));
}

export function previewImpact(
  currentStates: DashboardAccessState[],
  changes: DashboardAccessChange[],
): {
  changes: DashboardAccessChange[];
  rawChanges: DashboardAccessChange[];
  impact: DashboardAccessImpact;
  statesAfter: DashboardAccessState[];
} {
  const validated = validateChanges(changes);
  const rawChanges = computeRawDiff(currentStates, validated);
  const statesAfter = applyRawChanges(currentStates, rawChanges);
  const impact = computeImpactFromStates(currentStates, statesAfter);
  return { changes: validated, rawChanges, impact, statesAfter };
}

/** Returns a catalog lookup for UI/admin screens without exposing mutable data. */
export function getCatalogForSurface(surface: Surface) {
  return getCatalog(surface);
}

export { CATALOGS };
