export type Surface = "business" | "customer";

export type EntityType = "section" | "page";

export interface DashboardAccessState {
  surface: Surface;
  entityType: EntityType;
  entityKey: string;
  enabled: boolean;
}

export interface DashboardAccessChange {
  surface: Surface;
  entityType: EntityType;
  entityKey: string;
  enabled: boolean;
}

export interface CatalogView {
  /** Query-string parameter names that are views of this same page. */
  queryParams?: string[];
  /** Distinct path-only views owned by this page node. */
  pathSuffixes?: string[];
}

export interface CatalogPage {
  key: string;
  label: string;
  iconKey: string;
  href: string;
  /** Primary route patterns owned by this page node (Next.js style dynamic segments). */
  routePatterns: string[];
  /** Legacy/redirect aliases owned by the same node so redirects cannot bypass gates. */
  aliases?: string[];
  /** Query-only views are never separately gateable. */
  views?: CatalogView;
  /** Internal pages omitted from navigation lists (still gated like any page). */
  hiddenInNav?: boolean;
  /** Core lockout-preventing pages can never be disabled. */
  core?: boolean;
  children?: CatalogPage[];
}

export interface CatalogSection {
  key: string;
  label: string;
  iconKey: string;
  pages: CatalogPage[];
}

export interface AudienceCatalog {
  surface: Surface;
  label: string;
  routeRoot: string;
  sections: CatalogSection[];
}

export interface SectionNode {
  surface: Surface;
  section: CatalogSection;
  ancestors: CatalogPage[];
  page: CatalogPage;
}

export interface RouteMatch {
  surface: Surface;
  pathname: string;
  routePattern: string;
  section: CatalogSection;
  page: CatalogPage;
  ancestors: CatalogPage[];
}

export interface PageHiddenCause {
  entityType: EntityType;
  entityKey: string;
  reason: "section" | "ancestor" | "page";
}

export interface PageDecision {
  surface: Surface;
  pageKey: string;
  sectionKey: string;
  label: string;
  core: boolean;
  allowed: boolean;
  sectionEnabled: boolean;
  ownGateEnabled: boolean;
  ancestorsEnabled: boolean;
  hiddenBy: PageHiddenCause[];
}

export interface FilteredNavPage {
  key: string;
  label: string;
  iconKey: string;
  href: string;
  /** Effective access (section + ancestors + own gate). Disabled entries stay visible. */
  allowed: boolean;
  core?: boolean;
  children: FilteredNavPage[];
}

export interface FilteredNavSection {
  key: string;
  label: string;
  iconKey: string;
  /** Effective section gate. Disabled sections stay visible with allowed: false. */
  allowed: boolean;
  pages: FilteredNavPage[];
}

export interface FilteredNavigation {
  surface: Surface;
  sections: FilteredNavSection[];
}

export interface ImpactItem {
  surface: Surface;
  pageKey: string;
  label: string;
  sectionKey: string;
  sectionLabel: string;
  href: string;
  direct: boolean;
  inherited: boolean;
  causes: string[];
  hiddenBy: PageHiddenCause[];
}

export interface SurfaceImpact {
  surface: Surface;
  newlyHidden: ImpactItem[];
  newlyAvailable: ImpactItem[];
  newlyHiddenCount: number;
  newlyAvailableCount: number;
}

export interface DashboardAccessImpact {
  newlyHidden: ImpactItem[];
  newlyAvailable: ImpactItem[];
  newlyHiddenCount: number;
  newlyAvailableCount: number;
  bySurface: Partial<Record<Surface, SurfaceImpact>>;
}

export interface AggregateSnapshot {
  version: number;
  catalogVersion: string;
  updatedAt: string | null;
  updatedBy: string | null;
  updatedByName: string | null;
  updatedByEmail: string | null;
  states: DashboardAccessState[];
}

export interface SurfaceSnapshot {
  surface: Surface;
  version: number;
  catalogVersion: string;
  states: DashboardAccessState[];
}

export interface AuthLike {
  id?: string;
  role?: string | null;
  email?: string | null;
  name?: string | null;
}
