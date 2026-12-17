import { getAllRoutePatterns, isSurface, SURFACES } from "./catalog";
import type { RouteMatch, Surface } from "./types";

export function normalizePathname(pathname: string): string {
  if (!pathname) return "/";
  let path = pathname;
  const hashIndex = path.indexOf("#");
  if (hashIndex >= 0) path = path.slice(0, hashIndex);
  const queryIndex = path.indexOf("?");
  if (queryIndex >= 0) path = path.slice(0, queryIndex);
  if (!path.startsWith("/")) path = `/${path}`;
  path = path.replace(/\/+/g, "/");
  if (path.length > 1) path = path.replace(/\/+$/, "");
  try {
    path = decodeURIComponent(path);
  } catch {
    // Keep the raw path when it contains malformed escapes.
  }
  return path || "/";
}

interface PatternSegment {
  kind: "static" | "dynamic" | "wildcard";
  value: string;
}

function parsePattern(pattern: string): PatternSegment[] {
  const normalized = normalizePathname(pattern);
  const segments = normalized.split("/").filter(Boolean);
  return segments.map((segment) => {
    if (segment.startsWith("[...") && segment.endsWith("]")) {
      return { kind: "wildcard", value: segment.slice(4, -1) };
    }
    if (segment.startsWith("[") && segment.endsWith("]")) {
      return { kind: "dynamic", value: segment.slice(1, -1) };
    }
    return { kind: "static", value: segment };
  });
}

function matchesSegments(patternSegments: PatternSegment[], pathSegments: string[]): boolean {
  let pathIndex = 0;
  for (let i = 0; i < patternSegments.length; i += 1) {
    const segment = patternSegments[i];
    if (segment.kind === "wildcard") {
      // Wildcard must be the last segment and may match zero or more segments.
      return i === patternSegments.length - 1;
    }
    if (pathIndex >= pathSegments.length) return false;
    if (segment.kind === "static" && segment.value !== pathSegments[pathIndex]) {
      return false;
    }
    pathIndex += 1;
  }
  return pathIndex === pathSegments.length;
}

function segmentRank(segment: PatternSegment | undefined): number {
  if (!segment) return 0;
  if (segment.kind === "static") return 3;
  if (segment.kind === "dynamic") return 2;
  return 1;
}

/** Static segments win over dynamic segments, which win over wildcards. */
function comparePatternSpecificity(a: string, b: string): number {
  const aSegments = parsePattern(a);
  const bSegments = parsePattern(b);
  const max = Math.max(aSegments.length, bSegments.length);
  for (let i = 0; i < max; i += 1) {
    const aRank = segmentRank(aSegments[i]);
    const bRank = segmentRank(bSegments[i]);
    if (aRank !== bRank) return bRank - aRank;
    const aVal = aSegments[i]?.value ?? "";
    const bVal = bSegments[i]?.value ?? "";
    if (aVal !== bVal) return bVal.localeCompare(aVal);
  }
  if (aSegments.length !== bSegments.length) return bSegments.length - aSegments.length;
  return a.localeCompare(b);
}

export function resolveRoute(surface: Surface, pathname: string): RouteMatch | null {
  const normalized = normalizePathname(pathname);
  const pathSegments = normalized.split("/").filter(Boolean);
  const candidates = getAllRoutePatterns(surface).filter((entry) =>
    matchesSegments(parsePattern(entry.routePattern), pathSegments),
  );
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => comparePatternSpecificity(a.routePattern, b.routePattern));
  const winner = candidates[0];
  return {
    surface,
    pathname: normalized,
    routePattern: winner.routePattern,
    section: winner.section,
    page: winner.page,
    ancestors: winner.ancestors,
  };
}

/**
 * Resolve a pathname across all catalogs. Useful for preview/diagnostics where
 * the audience is not yet known. Returns one result per matching surface.
 */
export function resolveRouteAcrossSurfaces(pathname: string): RouteMatch[] {
  const matches: RouteMatch[] = [];
  for (const surface of SURFACES) {
    const match = resolveRoute(surface, pathname);
    if (match) matches.push(match);
  }
  return matches;
}

export function normalizeSurface(value: unknown): Surface | null {
  return isSurface(value) ? value : null;
}
