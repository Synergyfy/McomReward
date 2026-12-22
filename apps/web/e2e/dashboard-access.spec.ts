import { expect, test, type APIRequestContext, type FrameLocator, type Page } from "@playwright/test";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:4000/api/v1"
).replace(/\/$/, "");

const ACCOUNT_MANAGER_BASE = (
  process.env.NEXT_PUBLIC_CENTRAL_HUB_URL ||
  process.env.NEXT_PUBLIC_MCOM_SOLUTIONS_URL ||
  "http://localhost:3000"
).replace(/\/$/, "");
const ACCOUNT_MANAGER_URL = `${ACCOUNT_MANAGER_BASE}/dashboard/account-manager`;

const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL || "admin@centralhubsolution.com",
  password: process.env.E2E_ADMIN_PASSWORD || "AdminPass2026!",
};
const BUSINESS = {
  email: process.env.E2E_BUSINESS_EMAIL || "business2@example.com",
  password: process.env.E2E_BUSINESS_PASSWORD || "TestPass123!",
};
const CUSTOMER = {
  email: process.env.E2E_CUSTOMER_EMAIL || "participant1@example.com",
  password: process.env.E2E_CUSTOMER_PASSWORD || "TestPass123!",
};

type DesiredChange = {
  surface: "business" | "customer";
  entityType: "section" | "page";
  entityKey: string;
  enabled: boolean;
};

async function apiToken(
  request: APIRequestContext,
  path: string,
  credentials: { email: string; password: string },
) {
  const response = await request.post(`${API_BASE}${path}`, { data: credentials });
  expect(response.ok(), `login ${path} failed`).toBeTruthy();
  const body = await response.json();
  return body.accessToken || body.access_token;
}

async function adminToken(request: APIRequestContext) {
  return apiToken(request, "/auth/admin/login", ADMIN);
}

async function setAccessState(
  request: APIRequestContext,
  token: string,
  desired: DesiredChange[],
) {
  const response = await request.get(`${API_BASE}/admin/dashboard-access`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(response.ok()).toBeTruthy();
  const snapshot = await response.json();
  const changes = desired.filter((change) => {
    const current = snapshot.states.find(
      (state: any) =>
        state.surface === change.surface &&
        state.entityType === change.entityType &&
        state.entityKey === change.entityKey,
    );
    const enabled = current ? current.enabled : true;
    return enabled !== change.enabled;
  });
  if (changes.length === 0) return snapshot;
  const save = await request.put(`${API_BASE}/admin/dashboard-access`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      expectedVersion: snapshot.version,
      catalogVersion: snapshot.catalogVersion,
      changes,
    },
  });
  expect(save.ok()).toBeTruthy();
  return save.json();
}

async function loginUi(
  page: Page,
  path: string,
  credentials: { email: string; password: string },
  urlPredicate: (url: URL) => boolean,
) {
  await page.goto(path);
  await page.waitForSelector('button[type="submit"]');
  await page.waitForTimeout(600);
  await page.locator('input[type="email"]').fill(credentials.email);
  await page.locator('input[type="password"]').fill(credentials.password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(urlPredicate, { timeout: 30_000 });
}

async function expectRestrictedScreen(
  page: Page | FrameLocator,
  pageLabel: string,
) {
  const denied = page.locator('[data-testid="access-denied-disabled"]');
  await expect(denied).toBeVisible({ timeout: 20_000 });
  await expect(denied).toContainText("You can't access this page for now");
  await expect(denied).toContainText(
    `${pageLabel} is currently unavailable for your account. Please contact your account manager for assistance.`,
  );
  const contact = denied.locator('[data-testid="contact-account-manager"]');
  await expect(contact).toBeVisible();
  await expect(contact).toHaveAttribute("href", ACCOUNT_MANAGER_URL);
  await expect(contact).toHaveText("Contact Account Manager");
  await expect(denied.getByRole("button", { name: "Try again" })).toHaveCount(0);
  await expect(denied.getByText("Get help")).toHaveCount(0);
  await expect(denied.getByText("Contact Support")).toHaveCount(0);
  await expect(denied.getByRole("link", { name: "Back to Dashboard" })).toBeVisible();
}

test.describe.configure({ mode: "serial" });

test.describe("admin dashboard navigation access control", () => {
  test("admin edits per-audience switches, previews live with visible disabled nav, cancels safely, saves atomically and audits", async ({
    page,
    request,
  }) => {
    const token = await adminToken(request);
    await setAccessState(request, token, [
      { surface: "business", entityType: "page", entityKey: "business.deals", enabled: true },
      { surface: "business", entityType: "page", entityKey: "business.customers", enabled: true },
      { surface: "customer", entityType: "page", entityKey: "customer.wallet", enabled: true },
    ]);

    try {
      await loginUi(page, "/admin/login", ADMIN, (url) => url.pathname === "/admin/dashboard");
      await page.goto("/admin/dashboard-access");
      await expect(page.getByRole("heading", { name: "Dashboard Access" })).toBeVisible();
      await expect(page.locator("body")).toContainText("Pages stay visible in navigation");
      await expect(page.locator("body")).toContainText(
        "preserve their individual switches",
      );

      const preview = page.frameLocator('[data-testid="dashboard-access-preview-frame"]');
      await preview.locator('[data-testid="dashboard-access-preview"]').waitFor({ timeout: 20_000 });

      await page.locator('[data-testid="page-switch-business.deals"]').click();
      await expect(page.locator('[data-testid="draft-dirty-badge"]')).toBeVisible();
      // Disabled entries stay visible in the preview navigation, marked allowed=false.
      const previewDealsLink = preview.locator(
        'nav[aria-label="Business dashboard navigation"] a[data-nav-href="/dashboard/deals"]',
      );
      await expect(previewDealsLink).toBeVisible();
      await expect(previewDealsLink).toHaveAttribute("data-nav-allowed", "false");
      await expect(previewDealsLink).toContainText("Deals");

      // Clicking the disabled entry navigates to the route and renders the exact restricted screen.
      await previewDealsLink.click();
      await expectRestrictedScreen(preview, "Deals");
      await preview.getByRole("link", { name: "Back to Dashboard" }).click();
      await expect(preview.locator('[data-testid="preview-page-placeholder"]')).toBeVisible();

      // Direct URL input also renders the exact restricted screen with Contact Account Manager href.
      await preview.locator("#simulate-direct-url").fill("/dashboard/deals");
      await preview.locator('button:has-text("Go")').click();
      await expectRestrictedScreen(preview, "Deals");

      // Independent customer tab is still on.
      await page.locator('[data-testid="audience-tab-customer"]').click();
      await expect(page.locator('[data-testid="page-switch-customer.wallet"]')).toBeChecked();
      await expect(page.locator('[data-testid="page-switch-customer.home"]')).toBeDisabled();
      await expect(page.locator('[data-testid="section-switch-customer.section.home"]')).toBeDisabled();
      await expect(preview.locator('[data-testid="dashboard-access-preview"]')).toHaveAttribute(
        "data-preview-surface",
        "customer",
      );

      await page.locator('[data-testid="page-switch-customer.wallet"]').click();
      await expect(page.locator("body")).toContainText("Blocked when opened");
      const customerPreviewWalletLink = preview.locator(
        'nav[aria-label="Customer dashboard navigation"] a[data-nav-href="/participant/wallet"]',
      );
      await expect(customerPreviewWalletLink).toBeVisible();
      await expect(customerPreviewWalletLink).toHaveAttribute("data-nav-allowed", "false");
      await expect(customerPreviewWalletLink).toContainText("My Wallet");

      // Explicit mobile preview mode keeps disabled bottom-nav tabs visible and clickable.
      await page.locator('[data-testid="preview-viewport-mobile"]').click();
      await expect(
        preview.locator('[data-testid="dashboard-access-preview"][data-preview-viewport="mobile"]'),
      ).toBeVisible();
      const mobileWalletTab = preview.locator(
        'nav[aria-label="Primary dashboard navigation"] a[data-nav-href="/participant/wallet"]',
      );
      await expect(mobileWalletTab).toBeVisible();
      await expect(mobileWalletTab).toHaveAttribute("data-nav-allowed", "false");
      await mobileWalletTab.click();
      await expectRestrictedScreen(preview, "My Wallet");

      await page.locator('[data-testid="review-save-button"]').click();
      const dialog = page.locator('[role="dialog"]');
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText("Business");
      await expect(dialog).toContainText("Customer");
      await expect(dialog).toContainText("newly inaccessible");
      await expect(dialog).toContainText("stay visible in navigation");
      await expect(dialog).toContainText("Contact Account Manager");
      await expect(dialog).toContainText("You can't access this page for now");
      await expect(dialog).toContainText("Shared/public APIs");
      await page.locator('[data-testid="review-cancel-button"]').click();
      await expect(dialog).toBeHidden();
      await expect(page.locator('[data-testid="draft-dirty-badge"]')).toBeVisible();

      await page.locator('[data-testid="review-save-button"]').click();
      await page.locator('[data-testid="review-confirm-button"]').click();
      await expect(page.locator('[data-testid="draft-dirty-badge"]')).toBeHidden({ timeout: 20_000 });
      await expect(page.locator("body")).toContainText("Admin User");
      await expect(page.locator("body")).toContainText("Disable");
    } finally {
      await setAccessState(request, token, [
        { surface: "business", entityType: "page", entityKey: "business.deals", enabled: true },
        { surface: "business", entityType: "page", entityKey: "business.customers", enabled: true },
        { surface: "customer", entityType: "page", entityKey: "customer.wallet", enabled: true },
      ]);
    }
  });

  test("users see disabled entries still present across nav surfaces; clicking or direct URL shows restricted screen with env Contact Account Manager href; role mismatches stay separate", async ({
    browser,
    request,
  }) => {
    const token = await adminToken(request);
    await setAccessState(request, token, [
      { surface: "business", entityType: "page", entityKey: "business.deals", enabled: false },
      { surface: "business", entityType: "page", entityKey: "business.customers", enabled: false },
      { surface: "customer", entityType: "page", entityKey: "customer.wallet", enabled: false },
    ]);

    const businessContext = await browser.newContext();
    const customerContext = await browser.newContext();

    try {
      const business = await businessContext.newPage();
      const customer = await customerContext.newPage();

      await loginUi(business, "/business/login", BUSINESS, (url) => !url.pathname.includes("/login"));
      await business.goto("/dashboard");
      await business.waitForTimeout(1500);

      // Desktop sidebar keeps disabled entries visible, marked allowed=false, and clickable.
      const desktopDeals = business
        .locator('nav[aria-label="Business dashboard navigation"] a[data-nav-href="/dashboard/deals"]')
        .first();
      const desktopCustomers = business
        .locator('nav[aria-label="Business dashboard navigation"] a[data-nav-href="/dashboard/customers"]')
        .first();
      await expect(desktopDeals).toBeVisible({ timeout: 20_000 });
      await expect(desktopDeals).toHaveAttribute("data-nav-allowed", "false");
      await expect(desktopDeals).toContainText("Deals");
      await expect(desktopCustomers).toBeVisible();
      await expect(desktopCustomers).toHaveAttribute("data-nav-allowed", "false");

      let dealsApiRequested = false;
      business.on("request", (req) => {
        if (req.url().includes("/deals/my-deals")) dealsApiRequested = true;
      });
      await desktopDeals.click();
      await expect(business).toHaveURL(/\/dashboard\/deals$/);
      await expectRestrictedScreen(business, "Deals");
      await business.waitForTimeout(600);
      expect(dealsApiRequested).toBeFalsy();

      await business.getByRole("link", { name: "Back to Dashboard" }).click();
      await expect(business).toHaveURL(/\/dashboard$/);

      // Direct URL entry also shows the restricted screen and never mounts the page component.
      let directDealsApiRequested = false;
      business.on("request", (req) => {
        if (req.url().includes("/deals/my-deals")) directDealsApiRequested = true;
      });
      await business.goto("/dashboard/deals");
      await expectRestrictedScreen(business, "Deals");
      await expect(business).toHaveURL(/\/dashboard\/deals$/);
      await business.waitForTimeout(600);
      expect(directDealsApiRequested).toBeFalsy();

      // Mobile bottom nav keeps disabled entries visible and clickable.
      await business.setViewportSize({ width: 390, height: 844 });
      await business.goto("/dashboard");
      const mobileBottomCustomers = business.locator(
        'nav[aria-label="Primary dashboard navigation"] a[data-nav-href="/dashboard/customers"]',
      );
      await expect(mobileBottomCustomers).toBeVisible();
      await expect(mobileBottomCustomers).toHaveAttribute("data-nav-allowed", "false");
      await expect(mobileBottomCustomers).toContainText("Customers");
      // Open the mobile drawer and verify disabled entries remain visible there too.
      await business.locator("header button").first().click();
      const drawerDeals = business
        .locator('nav[aria-label="Business dashboard navigation"] a[data-nav-href="/dashboard/deals"]')
        .first();
      await expect(drawerDeals).toBeVisible();
      await expect(drawerDeals).toHaveAttribute("data-nav-allowed", "false");
      await business.setViewportSize({ width: 1280, height: 900 });

      // Role mismatch: business user opening a customer route gets the generic unavailable state.
      await business.goto("/participant/wallet");
      const unavailable = business.locator('[data-testid="access-denied-unavailable"]');
      await expect(unavailable).toBeVisible({ timeout: 20_000 });
      await expect(unavailable).toContainText("isn't available for your account");
      await expect(unavailable).not.toContainText("currently unavailable for your account");
      await expect(unavailable.locator('[data-testid="contact-account-manager"]')).toHaveCount(0);

      await customer.addInitScript(() => {
        try {
          window.localStorage.setItem("hasSeenWelcomeWishlistModal", "true");
        } catch {
          // Ignore storage errors in restricted contexts.
        }
      });
      await loginUi(customer, "/customer/login", CUSTOMER, (url) => url.pathname === "/participant");
      await customer.goto("/participant");
      await customer.waitForTimeout(1500);
      const desktopWallet = customer
        .locator('nav[aria-label="Customer dashboard navigation"] a[data-nav-href="/participant/wallet"]')
        .first();
      await expect(desktopWallet).toBeVisible({ timeout: 20_000 });
      await expect(desktopWallet).toHaveAttribute("data-nav-allowed", "false");
      await expect(desktopWallet).toContainText("My Wallet");
      const customerBottomWallet = customer.locator(
        'nav[aria-label="Primary dashboard navigation"] a[data-nav-href="/participant/wallet"]',
      );
      await expect(customerBottomWallet).toBeAttached();
      await expect(customerBottomWallet).toHaveAttribute("data-nav-allowed", "false");

      await customer.goto("/participant/wallet");
      await expectRestrictedScreen(customer, "My Wallet");

      await customer.goto("/dashboard");
      await expect(customer.locator('[data-testid="access-denied-unavailable"]')).toBeVisible();

      // Re-enable and restore access on the next navigation (no Retry button on restricted screen).
      await setAccessState(request, token, [
        { surface: "business", entityType: "page", entityKey: "business.deals", enabled: true },
        { surface: "business", entityType: "page", entityKey: "business.customers", enabled: true },
        { surface: "customer", entityType: "page", entityKey: "customer.wallet", enabled: true },
      ]);
      await business.goto("/dashboard/deals");
      await expect(business.locator('[data-testid="access-denied-disabled"]')).toBeHidden({
        timeout: 20_000,
      });
      await expect(
        business.locator('nav[aria-label="Business dashboard navigation"] a[data-nav-href="/dashboard/deals"]').first(),
      ).toHaveAttribute("data-nav-allowed", "true");
      await customer.goto("/participant/wallet");
      await expect(customer.locator('[data-testid="access-denied-disabled"]')).toBeHidden({
        timeout: 20_000,
      });

      // Active user loses access after an admin save on the next stale focus refresh; 403/denial never logs out.
      await setAccessState(request, token, [
        { surface: "business", entityType: "page", entityKey: "business.deals", enabled: false },
      ]);
      await business.waitForTimeout(5200);
      await business.evaluate(() => window.dispatchEvent(new Event("focus")));
      await expectRestrictedScreen(business, "Deals");
      const cookies = await businessContext.cookies();
      expect(cookies.some((cookie) => cookie.name === "mcom_rewards_access" && cookie.value)).toBeTruthy();
      expect(business.url()).not.toContain("/login");

      // Re-enable and confirm navigation restores access again.
      await setAccessState(request, token, [
        { surface: "business", entityType: "page", entityKey: "business.deals", enabled: true },
      ]);
      await business.goto("/dashboard/deals");
      await expect(business.locator('[data-testid="access-denied-disabled"]')).toBeHidden({
        timeout: 20_000,
      });
    } finally {
      await businessContext.close();
      await customerContext.close();
      await setAccessState(request, token, [
        { surface: "business", entityType: "page", entityKey: "business.deals", enabled: true },
        { surface: "business", entityType: "page", entityKey: "business.customers", enabled: true },
        { surface: "customer", entityType: "page", entityKey: "customer.wallet", enabled: true },
      ]);
    }
  });

  test("core pages reject crafted disables, concurrent saves conflict without overwriting draft, reduced motion and a11y are respected", async ({
    browser,
    request,
  }) => {
    const token = await adminToken(request);
    const snapshot = await request.get(`${API_BASE}/admin/dashboard-access`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await snapshot.json();
    const coreAttempt = await request.put(`${API_BASE}/admin/dashboard-access`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        expectedVersion: body.version,
        catalogVersion: body.catalogVersion,
        changes: [
          { surface: "business", entityType: "page", entityKey: "business.home", enabled: false },
        ],
      },
    });
    expect(coreAttempt.status()).toBe(400);
    expect((await coreAttempt.json()).code).toBe("CORE_ACCESS_LOCKED");

    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    try {
      await loginUi(page, "/admin/login", ADMIN, (url) => url.pathname === "/admin/dashboard");
      await page.goto("/admin/dashboard-access");
      await expect(page.getByRole("heading", { name: "Dashboard Access" })).toBeVisible();
      await page.waitForTimeout(1000);

      await page.locator('[data-testid="page-switch-business.analytics"]').click();
      const latestResponse = await request.get(`${API_BASE}/admin/dashboard-access`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const latest = await latestResponse.json();
      const customers = latest.states.find(
        (state: any) => state.surface === "business" && state.entityKey === "business.customers",
      );
      const otherSave = await request.put(`${API_BASE}/admin/dashboard-access`, {
        headers: { Authorization: `Bearer ${token}` },
        data: {
          expectedVersion: latest.version,
          catalogVersion: latest.catalogVersion,
          changes: [
            {
              surface: "business",
              entityType: "page",
              entityKey: "business.customers",
              enabled: customers ? !customers.enabled : false,
            },
          ],
        },
      });
      expect(otherSave.ok()).toBeTruthy();

      await page.locator('[data-testid="review-save-button"]').click();
      await page.locator('[data-testid="review-confirm-button"]').click();
      await expect(page.locator('[data-testid="save-version-conflict"]')).toBeVisible();
      await page.getByRole("button", { name: "Keep draft and close" }).click();
      await expect(page.locator('[data-testid="page-switch-business.analytics"]')).not.toBeChecked();

      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await page.waitForTimeout(1200);
      if (await page.locator('[data-testid="reload-latest-baseline"]').count()) {
        await page.locator('[data-testid="reload-latest-baseline"]').click();
      } else {
        await page.reload();
        await page.waitForSelector('h1:has-text("Dashboard Access")');
      }
      await expect(page.locator('[data-testid="draft-dirty-badge"]')).toBeHidden();

      // Reduced motion restricted screen: semantics, focus, exact copy, CTA, no animation/Retry.
      await setAccessState(request, token, [
        { surface: "business", entityType: "page", entityKey: "business.deals", enabled: false },
      ]);
      const reducedContext = await browser.newContext({ reducedMotion: "reduce" });
      try {
        const reducedPage = await reducedContext.newPage();
        await loginUi(reducedPage, "/business/login", BUSINESS, (url) => !url.pathname.includes("/login"));
        await reducedPage.goto("/dashboard/deals");
        await expectRestrictedScreen(reducedPage, "Deals");
        const denied = reducedPage.locator('[data-testid="access-denied-disabled"]');
        await expect(denied).toHaveAttribute("role", "alert");
        await expect(reducedPage.locator("#dashboard-access-denied-heading")).toBeFocused();
        await expect(reducedPage.locator("#dashboard-access-denied-heading")).toHaveText(
          "You can't access this page for now",
        );
        const animationName = await denied.evaluate((element) => getComputedStyle(element).animationName);
        expect(animationName).toBe("none");
      } finally {
        await reducedContext.close();
      }
    } finally {
      await context.close();
      await setAccessState(request, token, [
        { surface: "business", entityType: "page", entityKey: "business.deals", enabled: true },
        { surface: "business", entityType: "page", entityKey: "business.customers", enabled: true },
        { surface: "business", entityType: "page", entityKey: "business.analytics", enabled: true },
      ]);
    }
  });
});
