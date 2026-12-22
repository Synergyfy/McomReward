import * as fs from "fs";
import * as path from "path";
import {
  CATALOGS,
  CATALOG_VERSION,
  applyChanges,
  buildNavigation,
  canAccessPage,
  computeEffectiveImpactForSurface,
  computeRawDiff,
  evaluatePageDecision,
  filterNavigation,
  getAllRoutePatterns,
  getPageDecision,
  getPageNode,
  getSection,
  listAllPages,
  normalizePathname,
  previewImpact,
  resolveAudience,
  resolveRoute,
  sectionContainsCore,
  validateChanges,
  DashboardAccessValidationError,
  type DashboardAccessChange,
  type DashboardAccessState,
  type Surface,
} from "@mcom/dashboard-access";

const REPO_ROOT = path.resolve(__dirname, "../../../../..");
const WEB_APP = path.join(REPO_ROOT, "apps/web/src/app");

function discoverPageRoutes(rootDir: string, prefix: string): string[] {
  const routes: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name === "page.tsx") {
        const relative = path.relative(rootDir, dir);
        const segments = relative
          .split(path.sep)
          .filter(Boolean)
          .filter((segment) => !(segment.startsWith("(") && segment.endsWith(")")))
          .map((segment) => {
            // Next private folders/parallel slots are not URL segments.
            if (segment.startsWith("_")) return null;
            return segment;
          })
          .filter(Boolean) as string[];
        routes.push(
          segments.length === 0
            ? prefix
            : `${prefix}/${segments.join("/")}`,
        );
      }
    }
  };
  walk(rootDir);
  return routes.sort();
}

function concretePath(pattern: string): string {
  return pattern.replace(/\[[^\]]+\]/g, "sample-id");
}

describe("dashboard access shared catalog", () => {
  it("derives a stable catalog version hash", () => {
    expect(CATALOG_VERSION).toMatch(/^v1-[0-9a-f]{16}$/);
    expect(CATALOGS.business.surface).toBe("business");
    expect(CATALOGS.customer.surface).toBe("customer");
  });

  it("maps roles to server-side audiences, never treating admin as a controlled audience", () => {
    expect(resolveAudience("Business")).toBe("business");
    expect(resolveAudience("Participant")).toBe("customer");
    expect(resolveAudience("Admin")).toBeNull();
    expect(resolveAudience("Staff")).toBeNull();
    expect(resolveAudience("Partner")).toBeNull();
    expect(resolveAudience("Network")).toBeNull();
    expect(resolveAudience(undefined)).toBeNull();
  });

  it("keeps business-only and customer-only pages out of the other catalog", () => {
    for (const key of [
      "business.subscription",
      "business.access-pass",
      "business.staff",
      "business.campaigns.list",
      "business.deals",
      "business.analytics",
    ]) {
      expect(getPageNode("business", key)).not.toBeNull();
      expect(getPageNode("customer", key)).toBeNull();
    }
    for (const key of [
      "customer.wallet",
      "customer.market",
      "customer.my-campaigns",
      "customer.wishlist",
      "customer.stamp-rewards",
    ]) {
      expect(getPageNode("customer", key)).not.toBeNull();
      expect(getPageNode("business", key)).toBeNull();
    }
  });

  it("produces exact navigation labels per audience and omits only hiddenInNav pages", () => {
    const businessNav = filterNavigation("business", []);
    expect(businessNav.sections.map((section) => section.key)).toEqual([
      "business.section.overview",
      "business.section.insights",
      "business.section.rewards",
      "business.section.campaigns",
      "business.section.deals",
      "business.section.staff",
      "business.section.network",
      "business.section.business",
      "business.section.finance",
      "business.section.account",
    ]);
    const collectLabels = (pages: any[]): string[] =>
      pages.flatMap((page) => [page.label, ...collectLabels(page.children)]);
    expect(businessNav.sections.flatMap((section) => collectLabels(section.pages))).toEqual([
      "Overview",
      "Analytics",
      "Customers",
      "Wishlist Insights",
      "All Rewards",
      "Mall Rewards",
      "Partner Rewards",
      "Matching Points",
      "Campaigns",
      "Performance",
      "Deals",
      "Staff Management",
      "Add Staff",
      "Staff Campaigns",
      "Staff Customers",
      "Redeem Terminal",
      "Contacts",
      "Group Circles",
      "Referral",
      "Customer Contact",
      "Customer Activities",
      "QR Plaques",
      "Business Profile",
      "Progression",
      "Media Library",
      "Support & Help",
      "Wallet & Credits",
      "Credit Rewards",
      "Settings",
      "Subscription",
      "Access Pass",
    ]);

    const businessKeys = businessNav.sections.flatMap((section) =>
      section.pages.flatMap(function collect(page): string[] {
        return [page.key, ...page.children.flatMap(collect)];
      }),
    );
    expect(businessKeys).toContain("business.home");
    expect(businessKeys).toContain("business.campaigns.list");
    expect(businessKeys).toContain("business.staff.add");
    expect(businessKeys).not.toContain("business.campaigns.create");
    expect(businessKeys).not.toContain("business.campaigns.access");
    expect(businessKeys).not.toContain("business.rewards");

    const customerNav = filterNavigation("customer", []);
    expect(customerNav.sections.flatMap((section) => collectLabels(section.pages))).toEqual([
      "Home",
      "My Wallet",
      "My Gift Cards",
      "Credits & Rewards",
      "My Progression",
      "My Mall Rewards",
      "Partner Rewards",
      "Stamp Rewards",
      "Redemption",
      "My Campaigns",
      "My Wishlist",
      "Marketplace Hub",
      "Settings",
    ]);
    const customerKeys = customerNav.sections.flatMap((section) =>
      section.pages.map((page) => page.key),
    );
    expect(customerKeys).toEqual([
      "customer.home",
      "customer.wallet",
      "customer.gift-cards",
      "customer.credits",
      "customer.progression",
      "customer.mall-rewards",
      "customer.partner-rewards",
      "customer.stamp-rewards",
      "customer.redemption",
      "customer.my-campaigns",
      "customer.wishlist",
      "customer.market",
      "customer.settings",
    ]);
    expect(customerKeys).not.toContain("customer.local-discovery");
    expect(customerKeys).not.toContain("customer.notifications");
    expect(customerKeys).not.toContain("customer.activity");
    // Every catalog hiddenInNav page is omitted from navigation by construction.
    for (const surface of ["business", "customer"] as Surface[]) {
      const omitted = listAllPages(surface)
        .filter((item) => item.page.hiddenInNav)
        .map((item) => item.page.key);
      expect(omitted.length).toBeGreaterThan(0);
    }
  });

  it("protects always-on core pages and sections containing core pages", () => {
    for (const surface of ["business", "customer"] as Surface[]) {
      const corePages = listAllPages(surface).filter((item) => item.page.core);
      expect(corePages.length).toBeGreaterThan(0);
      for (const { page } of corePages) {
        expect(() =>
          validateChanges([
            {
              surface,
              entityType: "page",
              entityKey: page.key,
              enabled: false,
            },
          ]),
        ).toThrow(DashboardAccessValidationError);
        try {
          validateChanges([
            {
              surface,
              entityType: "page",
              entityKey: page.key,
              enabled: false,
            },
          ]);
        } catch (error) {
          expect((error as DashboardAccessValidationError).code).toBe(
            "CORE_ACCESS_LOCKED",
          );
          expect((error as DashboardAccessValidationError).details.pageKey).toBe(
            page.key,
          );
        }
        // Even a rogue direct state row cannot hide a core page.
        expect(
          canAccessPage(surface, [
            { surface, entityType: "page", entityKey: page.key, enabled: false },
          ], page.key),
        ).toBe(true);
      }
      for (const section of CATALOGS[surface].sections) {
        if (!sectionContainsCore(section)) continue;
        expect(() =>
          validateChanges([
            {
              surface,
              entityType: "section",
              entityKey: section.key,
              enabled: false,
            },
          ]),
        ).toThrow(DashboardAccessValidationError);
      }
    }
  });

  it("applies section and ancestor inheritance without erasing child settings", () => {
    const sectionOff: DashboardAccessState[] = [
      {
        surface: "business",
        entityType: "section",
        entityKey: "business.section.campaigns",
        enabled: false,
      },
      {
        surface: "business",
        entityType: "page",
        entityKey: "business.campaigns.create",
        enabled: false,
      },
      {
        surface: "business",
        entityType: "page",
        entityKey: "business.campaigns.list",
        enabled: true,
      },
      {
        surface: "business",
        entityType: "page",
        entityKey: "business.campaigns.edit",
        enabled: false,
      },
    ];
    const listDecision = getPageDecision(
      "business",
      sectionOff,
      "business.campaigns.list",
    );
    expect(listDecision?.allowed).toBe(false);
    expect(listDecision?.hiddenBy[0]).toMatchObject({
      entityType: "section",
      entityKey: "business.section.campaigns",
      reason: "section",
    });
    expect(
      canAccessPage("business", sectionOff, "business.campaigns.create"),
    ).toBe(false);

    const sectionOn = applyChanges(sectionOff, [
      {
        surface: "business",
        entityType: "section",
        entityKey: "business.section.campaigns",
        enabled: true,
      },
    ]);
    expect(canAccessPage("business", sectionOn, "business.campaigns.list")).toBe(true);
    // Individually off child stays off; individually on child is restored.
    expect(canAccessPage("business", sectionOn, "business.campaigns.create")).toBe(false);
    expect(canAccessPage("business", sectionOn, "business.campaigns.edit")).toBe(false);
    expect(canAccessPage("business", sectionOn, "business.campaigns.performance")).toBe(true);

    // Parent page off hides enabled children, restoring the parent restores them.
    const parentOff: DashboardAccessState[] = [
      {
        surface: "business",
        entityType: "page",
        entityKey: "business.staff",
        enabled: false,
      },
    ];
    expect(canAccessPage("business", parentOff, "business.staff.add")).toBe(false);
    const parentOn = applyChanges(parentOff, [
      {
        surface: "business",
        entityType: "page",
        entityKey: "business.staff",
        enabled: true,
      },
    ]);
    expect(canAccessPage("business", parentOn, "business.staff.add")).toBe(true);
  });

  it("handles query variants, trailing slashes, aliases, dynamic routes and static-before-dynamic matching", () => {
    expect(resolveRoute("business", "/dashboard/?tab=x#hash")?.page.key).toBe(
      "business.home",
    );
    expect(resolveRoute("business", "/dashboard/wallet/?tab=customer")?.page.key).toBe(
      "business.wallet",
    );
    expect(resolveRoute("business", "/dashboard/campaigns/list/")?.page.key).toBe(
      "business.campaigns.list",
    );
    // Static /list must beat the dynamic [campaignId] alias.
    expect(resolveRoute("business", "/dashboard/campaigns/list")?.routePattern).toBe(
      "/dashboard/campaigns/list",
    );
    expect(resolveRoute("business", "/dashboard/campaigns/abc-123/overview")?.page.key).toBe(
      "business.campaigns.detail",
    );
    expect(resolveRoute("business", "/dashboard/campaigns/abc-123")?.page.key).toBe(
      "business.campaigns.detail",
    );
    expect(
      resolveRoute("business", "/dashboard/campaigns/preview/abc/redeem-points")
        ?.page.key,
    ).toBe("business.campaigns.preview");
    expect(resolveRoute("business", "/dashboard/abc/perf".replace("perf", "performance"))?.page.key).toBe(
      "business.campaigns.performance",
    );
    expect(resolveRoute("business", "/dashboard/staff/campaigns/xyz")?.page.key).toBe(
      "business.staff.campaigns",
    );
    expect(resolveRoute("customer", "/participant/activity?type=points")?.page.key).toBe(
      "customer.activity",
    );
    expect(resolveRoute("customer", "/dashboard")).toBeNull();
    expect(resolveRoute("business", "/participant/wallet")).toBeNull();
  });

  it("owns every discovered dashboard route exactly once and has no phantom routes", () => {
    const roots: Array<{ surface: Surface; dir: string; prefix: string }> = [
      {
        surface: "business",
        dir: path.join(WEB_APP, "dashboard"),
        prefix: "/dashboard",
      },
      {
        surface: "customer",
        dir: path.join(WEB_APP, "participant"),
        prefix: "/participant",
      },
    ];

    for (const { surface, dir, prefix } of roots) {
      const discovered = discoverPageRoutes(dir, prefix);
      const catalogPatterns = getAllRoutePatterns(surface);

      const ownersByPattern = new Map<string, string[]>();
      for (const entry of catalogPatterns) {
        const normalized = normalizePathname(entry.routePattern);
        const owners = ownersByPattern.get(normalized) ?? [];
        owners.push(entry.page.key);
        ownersByPattern.set(normalized, owners);
      }
      for (const [pattern, owners] of ownersByPattern.entries()) {
        expect({ pattern, owners }).toEqual({
          pattern,
          owners: [owners[0]],
        });
      }

      const discoveredSet = new Set(discovered.map(normalizePathname));
      for (const route of discovered) {
        const normalized = normalizePathname(route);
        const owners = ownersByPattern.get(normalized) ?? [];
        expect({ route, surface, owners: owners.length }).toEqual({
          route,
          surface,
          owners: 1,
        });
        const match = resolveRoute(surface, concretePath(route));
        expect(match?.page.key).toBe(owners[0]);
      }

      for (const pattern of ownersByPattern.keys()) {
        expect(discoveredSet.has(pattern)).toBe(true);
      }
    }
  });

  it("keeps health/public/auth/client routes outside dashboard roots unowned", () => {
    for (const route of [
      "/",
      "/login",
      "/signup",
      "/admin/dashboard",
      "/dashboard-access-preview",
      "/api/health",
    ]) {
      expect(resolveRoute("business", route)).toBeNull();
      expect(resolveRoute("customer", route)).toBeNull();
    }
  });

  it("every catalog href resolves to its own page (and sidebar hardcoded dashboard hrefs resolve)", () => {
    for (const surface of ["business", "customer"] as Surface[]) {
      for (const { page } of listAllPages(surface)) {
        const concrete = concretePath(page.href);
        const match = resolveRoute(surface, concrete);
        expect({ page: page.key, resolved: match?.page.key }).toEqual({
          page: page.key,
          resolved: page.key,
        });
      }
    }
    const sidebarFiles = [
      path.join(REPO_ROOT, "apps/web/src/components/dashboard/sidebar/index.tsx"),
      path.join(REPO_ROOT, "apps/web/src/components/customer/sidebar/index.tsx"),
    ];
    for (const file of sidebarFiles) {
      const source = fs.readFileSync(file, "utf8");
      const matches = Array.from(
        source.matchAll(/["'`](\/(?:dashboard|participant)[A-Za-z0-9_\-/]*)["'`]/g),
      ).map((match) => match[1]);
      for (const href of matches) {
        const surface: Surface = href.startsWith("/dashboard") ? "business" : "customer";
        expect({ file: path.basename(path.dirname(path.dirname(file))), href, resolved: Boolean(resolveRoute(surface, href)) }).toMatchObject({
          href,
          resolved: true,
        });
      }
    }
  });

  it("validates change sets with typed errors: duplicates, surface mismatch, unknown keys and invalid types", () => {
    expect(() =>
      validateChanges([
        {
          surface: "business",
          entityType: "page",
          entityKey: "business.deals",
          enabled: false,
        },
        {
          surface: "business",
          entityType: "page",
          entityKey: "business.deals",
          enabled: true,
        },
      ]),
    ).toThrow(expect.objectContaining({ code: "DUPLICATE_CHANGE" }));

    try {
      validateChanges([
        {
          surface: "customer",
          entityType: "page",
          entityKey: "business.deals",
          enabled: false,
        },
      ]);
      throw new Error("expected validation error");
    } catch (error) {
      expect(error).toBeInstanceOf(DashboardAccessValidationError);
      expect((error as DashboardAccessValidationError).code).toBe("SURFACE_MISMATCH");
      expect((error as DashboardAccessValidationError).details.pageKey).toBe(
        "business.deals",
      );
    }

    try {
      validateChanges([
        {
          surface: "business",
          entityType: "page",
          entityKey: "business.nope",
          enabled: false,
        },
      ]);
      throw new Error("expected validation error");
    } catch (error) {
      expect((error as DashboardAccessValidationError).code).toBe(
        "UNKNOWN_ACCESS_KEY",
      );
    }

    expect(() =>
      validateChanges([
        {
          surface: "business",
          entityType: "page",
          entityKey: "business.section.deals",
          enabled: false,
        },
      ]),
    ).toThrow(expect.objectContaining({ code: "INVALID_ENTITY_TYPE" }));

    expect(
      validateChanges([
        {
          surface: "business",
          entityType: "page",
          entityKey: "business.deals",
          enabled: false,
        },
      ]),
    ).toHaveLength(1);
  });

  it("computes raw diffs, no-ops, restoration impact and deduplicated inherited/direct flags", () => {
    const current: DashboardAccessState[] = [];
    // Default true -> enabling is a no-op.
    const noop = computeRawDiff(current, [
      {
        surface: "business",
        entityType: "page",
        entityKey: "business.deals",
        enabled: true,
      },
    ]);
    expect(noop).toEqual([]);

    const disableSection: DashboardAccessChange[] = [
      {
        surface: "business",
        entityType: "section",
        entityKey: "business.section.deals",
        enabled: false,
      },
      {
        surface: "business",
        entityType: "page",
        entityKey: "business.deals.create",
        enabled: false,
      },
    ];
    const preview = previewImpact(current, disableSection);
    expect(preview.rawChanges).toHaveLength(2);
    const hiddenKeys = preview.impact.newlyHidden.map((item) => item.pageKey);
    expect(new Set(hiddenKeys).size).toBe(hiddenKeys.length);
    expect(hiddenKeys.sort()).toEqual(
      [
        "business.deals",
        "business.deals.create",
        "business.deals.edit",
        "business.deals.stats",
      ].sort(),
    );
    expect(preview.impact.newlyHiddenCount).toBe(4);
    const dealsItem = preview.impact.newlyHidden.find(
      (item) => item.pageKey === "business.deals",
    );
    expect(dealsItem).toMatchObject({ direct: false, inherited: true });
    const createItem = preview.impact.newlyHidden.find(
      (item) => item.pageKey === "business.deals.create",
    );
    expect(createItem).toMatchObject({ direct: true, inherited: true });
    expect(preview.impact.bySurface.business?.newlyHiddenCount).toBe(4);

    // Restoring section while page own setting remains off restores only the enabled children.
    const afterSectionOff = applyChanges(current, disableSection);
    const restore = previewImpact(afterSectionOff, [
      {
        surface: "business",
        entityType: "section",
        entityKey: "business.section.deals",
        enabled: true,
      },
    ]);
    expect(restore.impact.newlyAvailable.map((item) => item.pageKey).sort()).toEqual(
      ["business.deals", "business.deals.edit", "business.deals.stats"].sort(),
    );
    expect(restore.impact.newlyAvailable.find((item) => item.pageKey === "business.deals")?.inherited).toBe(true);
  });

  it("keeps disabled pages and sections in navigation with allowed: false and omits only hiddenInNav pages", () => {
    const states: DashboardAccessState[] = [
      {
        surface: "business",
        entityType: "section",
        entityKey: "business.section.deals",
        enabled: false,
      },
      {
        surface: "business",
        entityType: "page",
        entityKey: "business.analytics",
        enabled: false,
      },
    ];
    const nav = buildNavigation("business", states);
    const dealsSection = nav.sections.find(
      (section) => section.key === "business.section.deals",
    );
    expect(dealsSection).toBeDefined();
    expect(dealsSection?.allowed).toBe(false);
    // Disabled pages stay in navigation; the page route/gate handles the restricted screen.
    expect(dealsSection?.pages.find((page) => page.key === "business.deals")).toMatchObject({
      key: "business.deals",
      label: "Deals",
      allowed: false,
    });

    const insights = nav.sections.find((section) => section.key === "business.section.insights");
    expect(insights?.allowed).toBe(true);
    expect(insights?.pages.find((page) => page.key === "business.analytics")).toMatchObject({
      allowed: false,
    });
    expect(insights?.pages.find((page) => page.key === "business.customers")).toMatchObject({
      allowed: true,
    });
    expect(insights?.pages.map((page) => page.key)).toEqual([
      "business.analytics",
      "business.customers",
      "business.wishlist-insights",
    ]);

    const coreNav = nav.sections.find((section) => section.key === "business.section.overview");
    expect(coreNav?.allowed).toBe(true);
    expect(coreNav?.pages.find((page) => page.key === "business.home")).toMatchObject({
      allowed: true,
      core: true,
    });

    // Disabled parent page makes child nav entries allowed: false but still present.
    const parentOffNav = buildNavigation("business", [
      {
        surface: "business",
        entityType: "page",
        entityKey: "business.staff",
        enabled: false,
      },
    ]);
    const staffSection = parentOffNav.sections.find(
      (section) => section.key === "business.section.staff",
    );
    expect(staffSection?.allowed).toBe(true);
    expect(staffSection?.pages.find((page) => page.key === "business.staff")?.allowed).toBe(false);
    expect(
      staffSection?.pages
        .find((page) => page.key === "business.staff")
        ?.children.find((child) => child.key === "business.staff.add"),
    ).toMatchObject({ allowed: false });

    // Only hiddenInNav/internal entries are omitted.
    const allNavKeys = nav.sections.flatMap((section) =>
      section.pages.flatMap(function collect(page): string[] {
        return [page.key, ...page.children.flatMap(collect)];
      }),
    );
    for (const item of listAllPages("business")) {
      if (item.page.hiddenInNav) {
        expect(allNavKeys).not.toContain(item.page.key);
      } else {
        expect(allNavKeys).toContain(item.page.key);
      }
    }

    // State decision exposes hidden-by causes.
    const decision = getPageDecision("business", states, "business.deals");
    expect(decision?.allowed).toBe(false);
    expect(decision?.hiddenBy).toContainEqual({
      entityType: "section",
      entityKey: "business.section.deals",
      reason: "section",
    });
    expect(getSection("business", "business.section.deals")?.label).toBe("Deals");
  });

  it("computes impact independently per surface", () => {
    const before: DashboardAccessState[] = [];
    const after = applyChanges(before, [
      {
        surface: "customer",
        entityType: "section",
        entityKey: "customer.section.campaigns",
        enabled: false,
      },
    ]);
    const businessImpact = computeEffectiveImpactForSurface("business", before, after);
    const customerImpact = computeEffectiveImpactForSurface("customer", before, after);
    expect(businessImpact.newlyHiddenCount).toBe(0);
    expect(customerImpact.newlyHidden.map((item) => item.pageKey).sort()).toEqual([
      "customer.my-campaigns",
      "customer.wishlist",
    ]);
  });
});
