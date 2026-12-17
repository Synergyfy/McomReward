import type {
  AudienceCatalog,
  CatalogPage,
  CatalogSection,
  Surface,
} from "./types";

/*
 * Canonical dashboard catalogs.
 *
 * Every route under /dashboard (business) and /participant (customer) must be
 * owned by exactly one page node. Keys are stable semantic identifiers and are
 * never reused for a different page.
 */

const businessSections: CatalogSection[] = [
  {
    key: "business.section.overview",
    label: "Overview",
    iconKey: "layout-dashboard",
    pages: [
      {
        key: "business.home",
        label: "Overview",
        iconKey: "layout-dashboard",
        href: "/dashboard",
        routePatterns: ["/dashboard"],
        core: true,
      },
    ],
  },
  {
    key: "business.section.insights",
    label: "Insights",
    iconKey: "bar-chart",
    pages: [
      {
        key: "business.analytics",
        label: "Analytics",
        iconKey: "bar-chart",
        href: "/dashboard/analytics",
        routePatterns: ["/dashboard/analytics"],
      },
      {
        key: "business.customers",
        label: "Customers",
        iconKey: "users",
        href: "/dashboard/customers",
        routePatterns: ["/dashboard/customers"],
      },
      {
        key: "business.wishlist-insights",
        label: "Wishlist Insights",
        iconKey: "heart",
        href: "/dashboard/wishlist-insights",
        routePatterns: ["/dashboard/wishlist-insights"],
      },
    ],
  },
  {
    key: "business.section.rewards",
    label: "Rewards",
    iconKey: "gift",
    pages: [
      {
        key: "business.stamp-rewards",
        label: "All Rewards",
        iconKey: "gift",
        href: "/dashboard/stamp-rewards",
        routePatterns: ["/dashboard/stamp-rewards"],
        views: { queryParams: ["action"] },
      },
      {
        key: "business.mall-rewards",
        label: "Mall Rewards",
        iconKey: "ticket",
        href: "/dashboard/mall-rewards",
        routePatterns: ["/dashboard/mall-rewards"],
      },
      {
        key: "business.partner-rewards",
        label: "Partner Rewards",
        iconKey: "gift",
        href: "/dashboard/partner-rewards",
        routePatterns: ["/dashboard/partner-rewards"],
      },
      {
        key: "business.matching-points",
        label: "Matching Points",
        iconKey: "coins",
        href: "/dashboard/matching-points",
        routePatterns: ["/dashboard/matching-points"],
      },
      {
        key: "business.rewards",
        label: "Rewards Catalog",
        iconKey: "gift",
        href: "/dashboard/rewards",
        routePatterns: ["/dashboard/rewards"],
        hiddenInNav: true,
      },
    ],
  },
  {
    key: "business.section.campaigns",
    label: "Campaigns",
    iconKey: "megaphone",
    pages: [
      {
        key: "business.campaigns.list",
        label: "Campaigns",
        iconKey: "megaphone",
        href: "/dashboard/campaigns/list",
        routePatterns: ["/dashboard/campaigns/list"],
        children: [
          {
            key: "business.campaigns.create",
            label: "Create Campaign",
            iconKey: "megaphone",
            href: "/dashboard/campaigns/create",
            routePatterns: ["/dashboard/campaigns/create"],
            hiddenInNav: true,
            views: { queryParams: ["from", "dealName", "itemName", "wishlistId"] },
          },
          {
            key: "business.campaigns.edit",
            label: "Edit Campaign",
            iconKey: "megaphone",
            href: "/dashboard/campaigns/edit/[campaignId]",
            routePatterns: ["/dashboard/campaigns/edit/[campaignId]"],
            hiddenInNav: true,
          },
          {
            key: "business.campaigns.detail",
            label: "Campaign Details",
            iconKey: "megaphone",
            href: "/dashboard/campaigns/[campaignId]/overview",
            routePatterns: [
              "/dashboard/campaigns/[campaignId]/overview",
              "/dashboard/campaigns/[campaignId]/earn-points",
              "/dashboard/campaigns/[campaignId]/redeem-points",
              "/dashboard/campaigns/[campaignId]/contact-us",
            ],
            aliases: ["/dashboard/campaigns/[campaignId]"],
            hiddenInNav: true,
          },
          {
            key: "business.campaigns.preview",
            label: "Campaign Preview",
            iconKey: "megaphone",
            href: "/dashboard/campaigns/preview/[campaignId]/overview",
            routePatterns: [
              "/dashboard/campaigns/preview/[campaignId]/overview",
              "/dashboard/campaigns/preview/[campaignId]/earn-points",
              "/dashboard/campaigns/preview/[campaignId]/redeem-points",
              "/dashboard/campaigns/preview/[campaignId]/contact-us",
            ],
            aliases: ["/dashboard/campaigns/preview/[campaignId]"],
            hiddenInNav: true,
          },
        ],
      },
      {
        key: "business.campaigns.performance",
        label: "Performance",
        iconKey: "bar-chart",
        href: "/dashboard/campaign-performance",
        routePatterns: [
          "/dashboard/campaign-performance",
          "/dashboard/campaign-performance/[campaignId]",
        ],
        aliases: ["/dashboard/[id]/performance"],
      },
      {
        key: "business.campaigns.access",
        label: "Campaign Access",
        iconKey: "megaphone",
        href: "/dashboard/campaign-access",
        routePatterns: ["/dashboard/campaign-access"],
        hiddenInNav: true,
      },
    ],
  },
  {
    key: "business.section.deals",
    label: "Deals",
    iconKey: "tag",
    pages: [
      {
        key: "business.deals",
        label: "Deals",
        iconKey: "tag",
        href: "/dashboard/deals",
        routePatterns: ["/dashboard/deals"],
        children: [
          {
            key: "business.deals.create",
            label: "Create Deal",
            iconKey: "tag",
            href: "/dashboard/deals/create",
            routePatterns: ["/dashboard/deals/create"],
            hiddenInNav: true,
          },
          {
            key: "business.deals.edit",
            label: "Edit Deal",
            iconKey: "tag",
            href: "/dashboard/deals/edit/[id]",
            routePatterns: ["/dashboard/deals/edit/[id]"],
            hiddenInNav: true,
          },
          {
            key: "business.deals.stats",
            label: "Deal Analytics",
            iconKey: "tag",
            href: "/dashboard/deals/stats/[id]",
            routePatterns: ["/dashboard/deals/stats/[id]"],
            hiddenInNav: true,
          },
        ],
      },
    ],
  },
  {
    key: "business.section.staff",
    label: "Staff Management",
    iconKey: "users",
    pages: [
      {
        key: "business.staff",
        label: "Staff Management",
        iconKey: "users",
        href: "/dashboard/staff",
        routePatterns: ["/dashboard/staff"],
        children: [
          {
            key: "business.staff.add",
            label: "Add Staff",
            iconKey: "users",
            href: "/dashboard/staff/add",
            routePatterns: ["/dashboard/staff/add"],
          },
          {
            key: "business.staff.edit",
            label: "Edit Staff",
            iconKey: "users",
            href: "/dashboard/staff/edit/[id]",
            routePatterns: ["/dashboard/staff/edit/[id]"],
            hiddenInNav: true,
          },
          {
            key: "business.staff.campaigns",
            label: "Staff Campaigns",
            iconKey: "megaphone",
            href: "/dashboard/staff/campaigns",
            routePatterns: [
              "/dashboard/staff/campaigns",
              "/dashboard/staff/campaigns/[id]",
            ],
          },
          {
            key: "business.staff.customers",
            label: "Staff Customers",
            iconKey: "users",
            href: "/dashboard/staff/customers",
            routePatterns: ["/dashboard/staff/customers"],
          },
          {
            key: "business.staff.redeem",
            label: "Redeem Terminal",
            iconKey: "gift",
            href: "/dashboard/staff/redeem",
            routePatterns: ["/dashboard/staff/redeem"],
          },
        ],
      },
    ],
  },
  {
    key: "business.section.network",
    label: "My Network",
    iconKey: "award",
    pages: [
      {
        key: "business.network.contacts",
        label: "Contacts",
        iconKey: "award",
        href: "/dashboard/my-assets",
        routePatterns: ["/dashboard/my-assets"],
      },
      {
        key: "business.network.group-circles",
        label: "Group Circles",
        iconKey: "award",
        href: "/dashboard/my-assets/group-circles",
        routePatterns: [
          "/dashboard/my-assets/group-circles",
          "/dashboard/my-assets/group-circles/partner-offers",
        ],
        views: { queryParams: ["circleId", "circleName"] },
      },
      {
        key: "business.network.affiliate",
        label: "Referral",
        iconKey: "award",
        href: "/dashboard/affiliate",
        routePatterns: ["/dashboard/affiliate"],
      },
      {
        key: "business.network.customer-contact",
        label: "Customer Contact",
        iconKey: "users",
        href: "/dashboard/my-assets/customer-contact",
        routePatterns: ["/dashboard/my-assets/customer-contact"],
      },
      {
        key: "business.network.customer-activities",
        label: "Customer Activities",
        iconKey: "activity",
        href: "/dashboard/customer-activities",
        routePatterns: ["/dashboard/customer-activities"],
      },
      {
        key: "business.network.qr-plaques",
        label: "QR Plaques",
        iconKey: "qr-code",
        href: "/dashboard/my-assets/qr-plaques",
        routePatterns: ["/dashboard/my-assets/qr-plaques"],
        children: [
          {
            key: "business.network.qr-plaques.create",
            label: "Create QR Plaque",
            iconKey: "qr-code",
            href: "/dashboard/my-assets/qr-plaques/create",
            routePatterns: ["/dashboard/my-assets/qr-plaques/create"],
            hiddenInNav: true,
          },
        ],
      },
      {
        key: "business.network.marketing-materials",
        label: "Marketing Materials",
        iconKey: "image",
        href: "/dashboard/my-assets/marketing-materials",
        routePatterns: ["/dashboard/my-assets/marketing-materials"],
        hiddenInNav: true,
      },
      {
        key: "business.network.nfc-cards",
        label: "NFC Cards",
        iconKey: "image",
        href: "/dashboard/my-assets/nfc-cards",
        routePatterns: ["/dashboard/my-assets/nfc-cards"],
        hiddenInNav: true,
      },
      {
        key: "business.network.partner-network",
        label: "Partner Network",
        iconKey: "award",
        href: "/dashboard/my-assets/partner-network",
        routePatterns: ["/dashboard/my-assets/partner-network"],
        hiddenInNav: true,
      },
      {
        key: "business.network.revenue-analytics",
        label: "Revenue Analytics",
        iconKey: "bar-chart",
        href: "/dashboard/my-assets/revenue-analytics",
        routePatterns: ["/dashboard/my-assets/revenue-analytics"],
        hiddenInNav: true,
      },
      {
        key: "business.network.storefront-media",
        label: "Storefront Media",
        iconKey: "image",
        href: "/dashboard/my-assets/storefront-media",
        routePatterns: ["/dashboard/my-assets/storefront-media"],
        hiddenInNav: true,
      },
    ],
  },
  {
    key: "business.section.business",
    label: "Business",
    iconKey: "store",
    pages: [
      {
        key: "business.profile",
        label: "Business Profile",
        iconKey: "user",
        href: "/dashboard/profile",
        routePatterns: ["/dashboard/profile"],
        core: true,
      },
      {
        key: "business.progression",
        label: "Progression",
        iconKey: "star",
        href: "/dashboard/progression",
        routePatterns: ["/dashboard/progression"],
      },
      {
        key: "business.media-library",
        label: "Media Library",
        iconKey: "image",
        href: "/dashboard/media-library",
        routePatterns: ["/dashboard/media-library"],
      },
      {
        key: "business.support",
        label: "Support & Help",
        iconKey: "life-buoy",
        href: "/dashboard/support",
        routePatterns: ["/dashboard/support"],
      },
    ],
  },
  {
    key: "business.section.finance",
    label: "Wallet & Credits",
    iconKey: "wallet",
    pages: [
      {
        key: "business.wallet",
        label: "Wallet & Credits",
        iconKey: "wallet",
        href: "/dashboard/wallet",
        routePatterns: ["/dashboard/wallet"],
        views: { queryParams: ["tab"] },
      },
      {
        key: "business.cashback",
        label: "Credit Rewards",
        iconKey: "banknote",
        href: "/dashboard/cashback",
        routePatterns: ["/dashboard/cashback"],
        children: [
          {
            key: "business.cashback.settings",
            label: "Credit Reward Settings",
            iconKey: "banknote",
            href: "/dashboard/cashback/settings",
            routePatterns: ["/dashboard/cashback/settings"],
            hiddenInNav: true,
          },
        ],
      },
    ],
  },
  {
    key: "business.section.account",
    label: "Account & Billing",
    iconKey: "settings",
    pages: [
      {
        key: "business.account",
        label: "Settings",
        iconKey: "settings",
        href: "/dashboard/account",
        routePatterns: ["/dashboard/account"],
        core: true,
      },
      {
        key: "business.subscription",
        label: "Subscription",
        iconKey: "credit-card",
        href: "/dashboard/subscription",
        routePatterns: ["/dashboard/subscription"],
        core: true,
      },
      {
        key: "business.access-pass",
        label: "Access Pass",
        iconKey: "key-round",
        href: "/dashboard/access-pass",
        routePatterns: ["/dashboard/access-pass"],
        core: true,
      },
    ],
  },
];

const customerSections: CatalogSection[] = [
  {
    key: "customer.section.home",
    label: "Home",
    iconKey: "home",
    pages: [
      {
        key: "customer.home",
        label: "Home",
        iconKey: "home",
        href: "/participant",
        routePatterns: ["/participant"],
        core: true,
      },
    ],
  },
  {
    key: "customer.section.wallet-rewards",
    label: "Wallet & Rewards",
    iconKey: "wallet",
    pages: [
      {
        key: "customer.wallet",
        label: "My Wallet",
        iconKey: "wallet",
        href: "/participant/wallet",
        routePatterns: ["/participant/wallet"],
      },
      {
        key: "customer.gift-cards",
        label: "My Gift Cards",
        iconKey: "credit-card",
        href: "/participant/gift-cards",
        routePatterns: ["/participant/gift-cards"],
      },
      {
        key: "customer.credits",
        label: "Credits & Rewards",
        iconKey: "zap",
        href: "/participant/credits",
        routePatterns: ["/participant/credits"],
      },
      {
        key: "customer.progression",
        label: "My Progression",
        iconKey: "trophy",
        href: "/participant/progression",
        routePatterns: ["/participant/progression"],
      },
      {
        key: "customer.mall-rewards",
        label: "My Mall Rewards",
        iconKey: "ticket",
        href: "/participant/mall-rewards",
        routePatterns: ["/participant/mall-rewards"],
      },
      {
        key: "customer.partner-rewards",
        label: "Partner Rewards",
        iconKey: "gift",
        href: "/participant/partner-rewards",
        routePatterns: ["/participant/partner-rewards"],
      },
      {
        key: "customer.stamp-rewards",
        label: "Stamp Rewards",
        iconKey: "stamp",
        href: "/participant/stamp-rewards",
        routePatterns: ["/participant/stamp-rewards"],
      },
      {
        key: "customer.redemption",
        label: "Redemption",
        iconKey: "hand-coins",
        href: "/participant/redemption",
        routePatterns: ["/participant/redemption"],
      },
    ],
  },
  {
    key: "customer.section.campaigns",
    label: "Campaigns & Wishlist",
    iconKey: "megaphone",
    pages: [
      {
        key: "customer.my-campaigns",
        label: "My Campaigns",
        iconKey: "megaphone",
        href: "/participant/my-campaigns",
        routePatterns: ["/participant/my-campaigns"],
      },
      {
        key: "customer.wishlist",
        label: "My Wishlist",
        iconKey: "heart",
        href: "/participant/wishlist",
        routePatterns: ["/participant/wishlist"],
      },
    ],
  },
  {
    key: "customer.section.discover",
    label: "Discover",
    iconKey: "store",
    pages: [
      {
        key: "customer.market",
        label: "Marketplace Hub",
        iconKey: "store",
        href: "/participant/market",
        routePatterns: ["/participant/market"],
      },
      {
        key: "customer.local-discovery",
        label: "Local Discovery",
        iconKey: "map-pin",
        href: "/participant/local-discovery",
        routePatterns: ["/participant/local-discovery"],
        hiddenInNav: true,
      },
    ],
  },
  {
    key: "customer.section.account",
    label: "Account",
    iconKey: "settings",
    pages: [
      {
        key: "customer.settings",
        label: "Settings",
        iconKey: "settings",
        href: "/participant/settings",
        routePatterns: ["/participant/settings"],
        core: true,
      },
      {
        key: "customer.notifications",
        label: "Notifications",
        iconKey: "bell",
        href: "/participant/notifications",
        routePatterns: ["/participant/notifications"],
        hiddenInNav: true,
      },
      {
        key: "customer.activity",
        label: "Activity History",
        iconKey: "activity",
        href: "/participant/activity",
        routePatterns: ["/participant/activity"],
        hiddenInNav: true,
        views: { queryParams: ["type"] },
      },
    ],
  },
];

const catalogDefinition: Record<Surface, AudienceCatalog> = {
  business: {
    surface: "business",
    label: "Business",
    routeRoot: "/dashboard",
    sections: businessSections,
  },
  customer: {
    surface: "customer",
    label: "Customer",
    routeRoot: "/participant",
    sections: customerSections,
  },
};

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const key of Object.keys(value as Record<string, unknown>)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

export const SURFACES: Surface[] = ["business", "customer"];

export const CATALOGS: Record<Surface, AudienceCatalog> = deepFreeze(catalogDefinition);

export function isSurface(value: unknown): value is Surface {
  return value === "business" || value === "customer";
}

export function getCatalog(surface: Surface): AudienceCatalog {
  return CATALOGS[surface];
}

export function listAllPages(surface: Surface): Array<{
  section: CatalogSection;
  page: CatalogPage;
  ancestors: CatalogPage[];
}> {
  const result: Array<{
    section: CatalogSection;
    page: CatalogPage;
    ancestors: CatalogPage[];
  }> = [];
  const walk = (
    section: CatalogSection,
    pages: CatalogPage[],
    ancestors: CatalogPage[],
  ) => {
    for (const page of pages) {
      result.push({ section, page, ancestors });
      if (page.children?.length) {
        walk(section, page.children, [...ancestors, page]);
      }
    }
  };
  for (const section of CATALOGS[surface].sections) {
    walk(section, section.pages, []);
  }
  return result;
}

export function sectionContainsCore(section: CatalogSection): boolean {
  const hasCore = (pages: CatalogPage[]): boolean =>
    pages.some((page) => Boolean(page.core) || (page.children ? hasCore(page.children) : false));
  return hasCore(section.pages);
}

export function getSection(surface: Surface, sectionKey: string): CatalogSection | null {
  return CATALOGS[surface].sections.find((s) => s.key === sectionKey) ?? null;
}

export function getPageNode(
  surface: Surface,
  pageKey: string,
): { section: CatalogSection; page: CatalogPage; ancestors: CatalogPage[] } | null {
  for (const item of listAllPages(surface)) {
    if (item.page.key === pageKey) return item;
  }
  return null;
}

export function getAllRoutePatterns(
  surface: Surface,
): Array<{
  routePattern: string;
  section: CatalogSection;
  page: CatalogPage;
  ancestors: CatalogPage[];
  alias: boolean;
}> {
  const result: Array<{
    routePattern: string;
    section: CatalogSection;
    page: CatalogPage;
    ancestors: CatalogPage[];
    alias: boolean;
  }> = [];
  for (const item of listAllPages(surface)) {
    for (const routePattern of item.page.routePatterns) {
      result.push({ ...item, routePattern, alias: false });
    }
    for (const alias of item.page.aliases ?? []) {
      result.push({ ...item, routePattern: alias, alias: true });
    }
  }
  return result;
}

export function getCorePageKeys(surface: Surface): string[] {
  return listAllPages(surface)
    .filter((item) => item.page.core)
    .map((item) => item.page.key);
}

export function getSelectableSectionKeys(surface: Surface): string[] {
  return CATALOGS[surface].sections
    .filter((section) => !sectionContainsCore(section))
    .map((section) => section.key);
}

export function getSelectablePageKeys(surface: Surface): string[] {
  return listAllPages(surface)
    .filter((item) => !item.page.core)
    .map((item) => item.page.key);
}

/** Stable canonical serialization used to derive the catalog version hash. */
function canonicalize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const keys = Object.keys(value as Record<string, unknown>).sort();
    return `{${keys
      .map((key) => `${JSON.stringify(key)}:${canonicalize((value as Record<string, unknown>)[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function hashString(input: string, seed: number): number {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

const canonicalCatalog = canonicalize(catalogDefinition);
const hashA = hashString(canonicalCatalog, 2166136261).toString(16).padStart(8, "0");
const hashB = hashString(canonicalCatalog, 374761393).toString(16).padStart(8, "0");

/** Version/hash derived solely from the canonical catalog content. */
export const CATALOG_VERSION = `v1-${hashA}${hashB}`;

export function getCatalogVersion(): string {
  return CATALOG_VERSION;
}
