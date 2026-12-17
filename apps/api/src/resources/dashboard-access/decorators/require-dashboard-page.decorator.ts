import { SetMetadata } from "@nestjs/common";

export const DASHBOARD_PAGE_KEY = "dashboard_access_page_keys";

/**
 * Marks a controller/handler as owned by one or more dashboard pages.
 * Multiple keys are used only when an endpoint is page-exclusive for more
 * than one audience (the guard selects the key belonging to the caller's
 * server-derived audience).
 */
export const RequireDashboardPage = (...pageKeys: string[]) =>
  SetMetadata(DASHBOARD_PAGE_KEY, pageKeys);
