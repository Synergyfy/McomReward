import {
  CATALOGS,
  getCatalog,
  isSurface,
  listAllPages,
  sectionContainsCore,
  SURFACES,
} from "./catalog";
import type {
  CatalogPage,
  CatalogSection,
  DashboardAccessImpact,
  DashboardAccessState,
  FilteredNavPage,
  FilteredNavigation,
  FilteredNavSection,
  ImpactItem,
  PageDecision,
  PageHiddenCause,
  SectionNode,
  Surface,
  SurfaceImpact,
} from "./types";
import { resolveRoute } from "./routing";

export function resolveAudience(role: string | null | undefined): Surface | null {
  if (!role) return null;
  if (role === "Business" || role === "business") return "business";
  if (role === "Participant" || role === "participant") return "customer";
  return null;
}

export function stateMapKey(
  surface: Surface,
  entityType: "section" | "page",
  entityKey: string,
): string {
  return `${surface}|${entityType}|${entityKey}`;
}

export function indexStates(
  states: DashboardAccessState[] | null | undefined,
): Map<string, DashboardAccessState> {
  const map = new Map<string, DashboardAccessState>();
  for (const state of states ?? []) {
    if (!isSurface(state.surface)) continue;
    if (state.entityType !== "section" && state.entityType !== "page") continue;
    map.set(stateMapKey(state.surface, state.entityType, state.entityKey), state);
  }
  return map;
}

export function isRawEntityEnabled(
  stateIndex: Map<string, DashboardAccessState>,
  surface: Surface,
  entityType: "section" | "page",
  entityKey: string,
): boolean {
  const state = stateIndex.get(stateMapKey(surface, entityType, entityKey));
  return state ? state.enabled : true;
}

export function findSectionNode(surface: Surface, pageKey: string): SectionNode | null {
  for (const item of listAllPages(surface)) {
    if (item.page.key === pageKey) {
      return {
        surface,
        section: item.section,
        page: item.page,
        ancestors: item.ancestors,
      };
    }
  }
  return null;
}

function collectChangedEntities(
  stateIndexBefore: Map<string, DashboardAccessState>,
  stateIndexAfter: Map<string, DashboardAccessState>,
  surface: Surface,
): Set<string> {
  const changed = new Set<string>();
  for (const entityType of ["section", "page"] as const) {
    for (const section of CATALOGS[surface].sections) {
      if (entityType === "section") {
        if (
          isRawEntityEnabled(stateIndexBefore, surface, "section", section.key) !==
          isRawEntityEnabled(stateIndexAfter, surface, "section", section.key)
        ) {
          changed.add(`section|${section.key}`);
        }
      }
    }
  }
  for (const item of listAllPages(surface)) {
    if (
      isRawEntityEnabled(stateIndexBefore, surface, "page", item.page.key) !==
      isRawEntityEnabled(stateIndexAfter, surface, "page", item.page.key)
    ) {
      changed.add(`page|${item.page.key}`);
    }
  }
  return changed;
}

export function evaluatePageDecision(
  surface: Surface,
  states: DashboardAccessState[],
  pageKey: string,
): PageDecision | null {
  return evaluatePageDecisionWithIndex(surface, indexStates(states), pageKey);
}

function evaluatePageDecisionWithIndex(
  surface: Surface,
  stateIndex: Map<string, DashboardAccessState>,
  pageKey: string,
): PageDecision | null {
  const node = findSectionNode(surface, pageKey);
  if (!node) return null;
  const { section, page, ancestors } = node;
  const core = Boolean(page.core);
  const sectionIsLocked = sectionContainsCore(section);
  const sectionEnabled = sectionIsLocked
    ? true
    : isRawEntityEnabled(stateIndex, surface, "section", section.key);
  const ownGateEnabled = core
    ? true
    : isRawEntityEnabled(stateIndex, surface, "page", page.key);

  const hiddenBy: PageHiddenCause[] = [];
  if (!sectionEnabled) {
    hiddenBy.push({
      entityType: "section",
      entityKey: section.key,
      reason: "section",
    });
  }
  let ancestorsEnabled = true;
  for (const ancestor of ancestors) {
    const enabled = ancestor.core
      ? true
      : isRawEntityEnabled(stateIndex, surface, "page", ancestor.key);
    if (!enabled) {
      ancestorsEnabled = false;
      hiddenBy.push({
        entityType: "page",
        entityKey: ancestor.key,
        reason: "ancestor",
      });
    }
  }
  if (!ownGateEnabled) {
    hiddenBy.push({
      entityType: "page",
      entityKey: page.key,
      reason: "page",
    });
  }

  return {
    surface,
    pageKey: page.key,
    sectionKey: section.key,
    label: page.label,
    core,
    allowed: sectionEnabled && ancestorsEnabled && ownGateEnabled,
    sectionEnabled,
    ownGateEnabled,
    ancestorsEnabled,
    hiddenBy,
  };
}

export function getPageDecision(
  surface: Surface,
  states: DashboardAccessState[],
  pageKey: string,
): PageDecision | null {
  return evaluatePageDecision(surface, states, pageKey);
}

export function canAccessPage(
  surface: Surface,
  states: DashboardAccessState[],
  pageKey: string,
): boolean {
  const decision = evaluatePageDecision(surface, states, pageKey);
  return decision ? decision.allowed : false;
}

function buildNavPages(
  surface: Surface,
  stateIndex: Map<string, DashboardAccessState>,
  pages: CatalogPage[],
  inheritedAllowed: boolean,
): FilteredNavPage[] {
  const result: FilteredNavPage[] = [];
  for (const page of pages) {
    // Only internal pages explicitly marked hiddenInNav are omitted from navigation.
    if (page.hiddenInNav) continue;
    const ownEnabled = page.core
      ? true
      : isRawEntityEnabled(stateIndex, surface, "page", page.key);
    const allowed = inheritedAllowed && ownEnabled;
    const children = page.children
      ? buildNavPages(surface, stateIndex, page.children, allowed)
      : [];
    result.push({
      key: page.key,
      label: page.label,
      iconKey: page.iconKey,
      href: page.href,
      allowed,
      core: page.core,
      children,
    });
  }
  return result;
}

/**
 * Builds the full navigation tree for a snapshot. Disabled sections/pages are
 * intentionally kept with allowed: false so navigation surfaces can keep them
 * visible and route clicks through the access gate.
 */
export function buildNavigation(
  surface: Surface,
  states: DashboardAccessState[],
): FilteredNavigation {
  const stateIndex = indexStates(states);
  const sections: FilteredNavSection[] = [];
  for (const section of CATALOGS[surface].sections) {
    const sectionAllowed = sectionContainsCore(section)
      ? true
      : isRawEntityEnabled(stateIndex, surface, "section", section.key);
    const pages = buildNavPages(surface, stateIndex, section.pages, sectionAllowed);
    if (pages.length === 0) continue;
    sections.push({
      key: section.key,
      label: section.label,
      iconKey: section.iconKey,
      allowed: sectionAllowed,
      pages,
    });
  }
  return { surface, sections };
}

/** Backwards-compatible alias for buildNavigation (now includes disabled entries). */
export function filterNavigation(
  surface: Surface,
  states: DashboardAccessState[],
): FilteredNavigation {
  return buildNavigation(surface, states);
}

export function getVisiblePageKeys(
  surface: Surface,
  states: DashboardAccessState[],
): string[] {
  const nav = filterNavigation(surface, states);
  const keys: string[] = [];
  const walk = (pages: FilteredNavPage[]) => {
    for (const page of pages) {
      keys.push(page.key);
      if (page.children.length) walk(page.children);
    }
  };
  for (const section of nav.sections) walk(section.pages);
  return keys;
}

interface RouteGateAllowed {
  status: "allowed";
  pageKey: string;
  page: CatalogPage;
  section: CatalogSection;
  decision: PageDecision;
}

interface RouteGateDenied {
  status: "disabled";
  pageKey: string;
  page: CatalogPage;
  section: CatalogSection;
  decision: PageDecision;
  hiddenBy: PageHiddenCause[];
}

interface RouteGateUnavailable {
  status: "unavailable";
  pathname: string;
  reason: "UNMAPPED_ROUTE" | "ROLE_MISMATCH";
}

export type RouteGateResult = RouteGateAllowed | RouteGateDenied | RouteGateUnavailable;

export function getRouteGate(
  surface: Surface,
  states: DashboardAccessState[],
  pathname: string,
  options?: { otherSurfaceRouteExists?: boolean },
): RouteGateResult {
  const match = resolveRoute(surface, pathname);
  if (!match) {
    const otherSurfaceRouteExists = Boolean(options?.otherSurfaceRouteExists);
    return {
      status: "unavailable",
      pathname,
      reason: otherSurfaceRouteExists ? "ROLE_MISMATCH" : "UNMAPPED_ROUTE",
    };
  }
  const decision = evaluatePageDecision(surface, states, match.page.key);
  if (!decision) {
    return { status: "unavailable", pathname, reason: "UNMAPPED_ROUTE" };
  }
  if (!decision.allowed) {
    return {
      status: "disabled",
      pageKey: match.page.key,
      page: match.page,
      section: match.section,
      decision,
      hiddenBy: decision.hiddenBy,
    };
  }
  return {
    status: "allowed",
    pageKey: match.page.key,
    page: match.page,
    section: match.section,
    decision,
  };
}

function changedEntityLabels(
  surface: Surface,
  changed: Set<string>,
  section: CatalogSection,
  page: CatalogPage,
  ancestors: CatalogPage[],
): { direct: boolean; inherited: boolean; causes: string[] } {
  const causes: string[] = [];
  const direct = changed.has(`page|${page.key}`);
  if (direct) causes.push(page.key);
  let inherited = false;
  if (changed.has(`section|${section.key}`)) {
    inherited = true;
    causes.push(section.key);
  }
  for (const ancestor of ancestors) {
    if (changed.has(`page|${ancestor.key}`)) {
      inherited = true;
      causes.push(ancestor.key);
    }
  }
  return { direct, inherited, causes };
}

export function computeEffectiveImpactForSurface(
  surface: Surface,
  statesBefore: DashboardAccessState[],
  statesAfter: DashboardAccessState[],
): SurfaceImpact {
  const beforeIndex = indexStates(statesBefore);
  const afterIndex = indexStates(statesAfter);
  const changed = collectChangedEntities(beforeIndex, afterIndex, surface);
  const newlyHidden: ImpactItem[] = [];
  const newlyAvailable: ImpactItem[] = [];

  for (const { section, page, ancestors } of listAllPages(surface)) {
    const before = evaluatePageDecisionWithIndex(surface, beforeIndex, page.key);
    const after = evaluatePageDecisionWithIndex(surface, afterIndex, page.key);
    if (!before || !after) continue;
    if (before.allowed === after.allowed) continue;
    const { direct, inherited, causes } = changedEntityLabels(
      surface,
      changed,
      section,
      page,
      ancestors,
    );
    const item: ImpactItem = {
      surface,
      pageKey: page.key,
      label: page.label,
      sectionKey: section.key,
      sectionLabel: section.label,
      href: page.href,
      direct,
      inherited,
      causes,
      hiddenBy: after.allowed ? before.hiddenBy : after.hiddenBy,
    };
    if (before.allowed && !after.allowed) newlyHidden.push(item);
    else if (!before.allowed && after.allowed) newlyAvailable.push(item);
  }

  return {
    surface,
    newlyHidden,
    newlyAvailable,
    newlyHiddenCount: newlyHidden.length,
    newlyAvailableCount: newlyAvailable.length,
  };
}

export function computeImpactFromStates(
  statesBefore: DashboardAccessState[],
  statesAfter: DashboardAccessState[],
  surfaces: Surface[] = SURFACES,
): DashboardAccessImpact {
  const bySurface: Partial<Record<Surface, SurfaceImpact>> = {};
  const newlyHidden: ImpactItem[] = [];
  const newlyAvailable: ImpactItem[] = [];
  const seenHidden = new Set<string>();
  const seenAvailable = new Set<string>();

  for (const surface of surfaces) {
    const impact = computeEffectiveImpactForSurface(surface, statesBefore, statesAfter);
    bySurface[surface] = impact;
    for (const item of impact.newlyHidden) {
      const key = `${item.surface}|${item.pageKey}`;
      if (!seenHidden.has(key)) {
        seenHidden.add(key);
        newlyHidden.push(item);
      }
    }
    for (const item of impact.newlyAvailable) {
      const key = `${item.surface}|${item.pageKey}`;
      if (!seenAvailable.has(key)) {
        seenAvailable.add(key);
        newlyAvailable.push(item);
      }
    }
  }

  return {
    newlyHidden,
    newlyAvailable,
    newlyHiddenCount: newlyHidden.length,
    newlyAvailableCount: newlyAvailable.length,
    bySurface,
  };
}

export function getCatalogSurfaceLabel(surface: Surface): string {
  return getCatalog(surface).label;
}
