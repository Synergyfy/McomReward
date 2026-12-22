# Dashboard Navigation Access Control

Platform admins can independently enable/disable dashboard pages and sections per audience.
The catalog and all pure access helpers live in the shared package
`packages/dashboard-access` (`@mcom/dashboard-access`) and are consumed by the NestJS API,
the user app runtime, and the admin editor/preview.

## 1. Audiences, routes and assumptions

| Audience | Server role | Dashboard root | Notes |
| --- | --- | --- | --- |
| `business` | `Business` | `/dashboard` | Business owner/manager dashboard. |
| `customer` | `Participant` | `/participant` | Participant/customer dashboard. |
| admin | `Admin` | `/admin` | Exempt from audience switches; controls them. |
| unsupported | `Staff`, `Partner`, `Network` | — | Not controlled by this feature; `/dashboard-access/me` rejects them with `UNSUPPORTED_ROLE`. |

- Audience is always derived from the authenticated JWT role on the server. Client-supplied
  surface/audience parameters are never used for access decisions.
- There are currently no dashboard routes shared between the business and customer catalogs;
  each audience has its own canonical catalog. Business-only pages (plans/subscription, access
  pass, staff, campaigns, deals, analytics, etc.) are absent from the customer catalog, and
  customer-only pages (wallet, wishlist, marketplace, stamp rewards, etc.) are absent from the
  business catalog.
- Admin preview tokens are normal-auth-incompatible: they are signed with a key derived from
  `JWT_SECRET` (`HMAC-SHA256(secret, "mcom-rewards:dashboard-access-preview:v1")`), carry
  `aud: "dashboard-access-preview"`, `scope: "dashboard-access:preview"`, a dedicated
  `tokenType`, and a 30–900s expiry (default 300s).

### Always-on core pages

Core pages cannot be disabled (UI lock + catalog validation rejects crafted API requests; even a
rogue DB state row is ignored for core pages). Sections containing core pages cannot be disabled
as a whole, while their other pages remain toggleable.

- Business: `business.home` (`/dashboard`), `business.profile` (`/dashboard/profile`),
  `business.account` (`/dashboard/account`), `business.subscription` (`/dashboard/subscription`),
  `business.access-pass` (`/dashboard/access-pass`). Subscription/access-pass are core because
  the dashboard layout redirects inactive businesses to access-pass recovery.
- Customer: `customer.home` (`/participant`), `customer.settings` (`/participant/settings`).
- Auth/logout/public routes are outside the dashboard catalogs and always available.

### Route/catalog ownership

- Every route file under `apps/web/src/app/dashboard/**` and `apps/web/src/app/participant/**`
  is owned by exactly one page node per audience. Aliases/redirects are owned by the same node
  (`/dashboard/campaigns/[campaignId]` → campaign detail, `/dashboard/[id]/performance` →
  campaign performance, `/dashboard/campaigns/preview/[campaignId]` → campaign preview).
- Query-only variants (`/dashboard/wallet?tab=customer`, `/dashboard/staff/campaigns/[id]`,
  `/participant/activity?type=...`, `?action=claimReward`, etc.) are views of the owning page
  and are not independently gateable.
- Static segments win over dynamic segments; trailing slashes/query/hash are normalized.
- Disabled pages/sections stay visible in every navigation surface with `allowed: false`; only
  internal pages explicitly marked `hiddenInNav` are omitted (`business.rewards`, campaign
  create/edit/detail/preview, staff edit, deal create/edit/stats, cashback settings, QR plaque
  create, marketing materials, NFC cards, partner network, revenue analytics, storefront media,
  customer local-discovery/notifications/activity).
- Coverage is enforced by `apps/api/src/resources/dashboard-access/catalog.spec.ts`, which
  discovers real route files and sidebar hrefs, asserting complete single ownership with no
  phantom/unmapped routes.

### API ownership and guard order

Page-exclusive controllers/handlers are decorated with
`@RequireDashboardPage("page.key")` (and multi-key for endpoints page-exclusive for both
audiences, e.g. partner rewards). The global guard runs **after** authentication
(`JwtAuthGuard`), role/subscription (`RolesGuard`, `MembershipGuard`), capability
(`CapabilitiesGuard`) and tenant ownership (`TenantOwnershipGuard`).

- Admin accounts bypass audience gates.
- If a decorated key does not exist for the caller's audience, the page gate is skipped so
  shared endpoints keep working under normal role/ownership guards.
- If a key exists, section + all ancestor pages + own page gates are checked; denial returns
  HTTP 403 `{ code: "DASHBOARD_PAGE_DISABLED", details: { pageKey } }`.
- Shared/public APIs are intentionally left ungated: auth, profile, subscriptions, checkout,
  public catalog/campaigns/deals, webhooks, admin APIs, notifications, credits, analytics,
  customer progression, participant balances/scanning, etc.
- Gated examples: campaign/deal/staff/network/QR plaque/wallet/media-library/stamp/mall-reward/
  wishlist/customer campaign/credits-unlock/partner-reward endpoints and other page-exclusive
  feature areas.

## 2. Persistence

Migration: `apps/api/src/database/migrations/1770000000034-CreateDashboardAccessControl.ts`

- `dashboard_access_control`: singleton `id='global'`, `version` (starts at 0), `updated_by`,
  `updated_by_name`, `updated_by_email`, `updated_at`.
- `dashboard_access_states`: composite PK `(surface, entity_type, entity_key)`, `enabled`
  (missing row = enabled), `updated_by`, `updated_at`.
- `dashboard_access_audit_logs`: `version`, actor id/name/email, `catalog_version`,
  `raw_changes` jsonb, `effective_summary` jsonb, `created_at`.

The migration inserts the singleton and needs no state backfill. Stale state rows for removed
catalog keys are ignored by all decisions/snapshots.

Save semantics: transaction + `SELECT … FOR UPDATE` on the singleton; optimistic concurrency
`expectedVersion` (409 `VERSION_CONFLICT` with current version); `catalogVersion` mismatch
(409 `CATALOG_VERSION_MISMATCH`); server-recomputed raw diffs/impact; no-op saves do not
increment version; raw state upserts + audit log + version bump + `pg_notify` emitted inside the
transaction; both audiences atomically saved. Local cache is primed after commit; other
instances invalidate via Postgres `LISTEN dashboard_access_changed`.

## 3. Endpoints (prefix `/api/v1`)

- `GET /dashboard-access/me` — authenticated caller’s audience snapshot
  `{ surface, version, catalogVersion, states }`; rejects unsupported roles (`UNSUPPORTED_ROLE`).
- `POST /dashboard-access/preview/verify` — public; verifies preview-scoped tokens only.
- `GET /admin/dashboard-access` — admin-only fresh committed snapshot.
- `POST /admin/dashboard-access/preview` — admin-only validation + effective impact, no mutation.
- `PUT /admin/dashboard-access` — admin-only atomic save (`expectedVersion`, `catalogVersion`,
  `changes`).
- `GET /admin/dashboard-access/audit?page=1&limit=10` — admin-only paginated audit.
- `POST /admin/dashboard-access/preview-token` — admin-only short-lived preview token.

Typed validation errors: `INVALID_CHANGE`, `DUPLICATE_CHANGE`, `UNKNOWN_ACCESS_KEY`,
`SURFACE_MISMATCH`, `INVALID_ENTITY_TYPE`, `CORE_ACCESS_LOCKED`; structured `details` are
preserved by the global exception filter. Access state load failure returns 503
`DASHBOARD_ACCESS_UNAVAILABLE` (fail closed).

## 4. Runtime

- `DashboardAccessProvider` (`apps/web/src/context/DashboardAccessContext.tsx`) fetches
  `/dashboard-access/me` with React Query keyed by user id + audience. It renders a shell
  skeleton until ready and a retryable fail-closed error screen on failure. It refreshes on a
  30s poll, window focus, reconnect/online, visibility, bfcache `pageshow`, and route changes
  with a snapshot older than 5s. It exposes `canAccessPage`, `getPageDecision`, `getRouteGate`,
  `visibleNavigation`, and `refresh`.
- Both dashboard layouts wrap content in `DashboardSurfaceGate` (role-mismatched/unmapped root
  shows the separate generic “not available for your account” state, without Contact Account
  Manager) and `DashboardRouteGate` (disabled page shows the restricted `AccessDenied` screen
  while keeping shell/nav/URL and never mounting the page component).
- Disabled restricted screen (`AccessDenied`): heading **“You can't access this page for now”**,
  copy **“{Page} is currently unavailable for your account. Please contact your account manager
  for assistance.”**, primary **Contact Account Manager** CTA linking to the env-built
  `${NEXT_PUBLIC_CENTRAL_HUB_URL}/dashboard/account-manager` (fallback
  `NEXT_PUBLIC_MCOM_SOLUTIONS_URL`), secondary **Back to Dashboard**. No Retry or Contact Support
  actions; accessible animation respects `prefers-reduced-motion` and heading focus/semantics.
- Navigation (business/customer sidebars, mobile drawers, business/customer bottom navs, preview
  mobile/desktop navs, and optional proactive shortcut CTAs) is catalog-driven via `DashboardNav`.
  `buildNavigation` keeps disabled pages/sections with `allowed: false` and only omits
  `hiddenInNav` pages. Disabled entries stay visible and clickable (no pointer blocking); clicking
  navigates to the route so the access gate shows the restricted screen.
- Typed 403 handling in `apps/web/src/services/api.ts`: detects `DASHBOARD_PAGE_DISABLED`,
  never refreshes/logs out/redirects, dispatches `dashboard-access:page-disabled` with `pageKey`;
  the provider refetches and only force-denies the current route when the rejected page matches
  the current resolved page. Forced denial clears on the next successful snapshot refresh or
  navigation; there is no Retry button on the restricted screen.
- Preview route: `/dashboard-access-preview` is an isolated minimal layout (root providers skipped),
  data-free, `noindex`, CSP `frame-ancestors` restricted to allowed admin origins, verifies the
  fragment token via the public API endpoint, clears the fragment from history, validates
  origin-checked `postMessage` drafts `{ surface, states, viewport }`, supports explicit
  desktop/mobile modes, includes a “Simulate direct URL” input, keeps disabled entries visible in
  preview navigation, and reuses `DashboardNav` and the exact `AccessDenied` component/CTA.
- Admin editor: `/admin/dashboard-access` (linked in admin sidebar; `/admin/settings` redirects
  there). Includes audience tabs with pending badges, section/page/child switches, core locks,
  inherited-block messaging with preserved individual settings, dirty markers, reset,
  `beforeunload` guard, background version-conflict banner, live iframe preview, server preview
  review dialog with grouped/deduplicated impact and confirm/cancel, 409 conflict handling,
  catalog mismatch reload, and audit panel. Editor helper/review copy uses “accessible” vs
  “blocked when opened”, notes pages stay visible in navigation and preserve individual switches,
  and explains the restricted screen + Contact Account Manager scope; audit shows newly
  inaccessible/restored counts.

## 5. Environment variables

API:

| Variable | Default | Purpose |
| --- | --- | --- |
| `DASHBOARD_ACCESS_CACHE_TTL_MS` | `15000` | Bounded fallback TTL for cached snapshot when LISTEN/NOTIFY is unavailable. Worst-case API authorization staleness = this value. |
| `DASHBOARD_ACCESS_LISTENER_ENABLED` | `true` | Set `false` for serverless/restricted environments; TTL fallback still applies. |
| `DASHBOARD_ACCESS_PREVIEW_TOKEN_TTL_SECONDS` | `300` | Preview token lifetime (30–900s). |

Web:

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_DASHBOARD_PREVIEW_URL` | `${NEXT_PUBLIC_APP_URL}/dashboard-access-preview` (or current origin) | Preview iframe URL; must be an allowed origin. |
| `NEXT_PUBLIC_APP_URL` | — | Fallback preview URL origin. |
| `NEXT_PUBLIC_DASHBOARD_PREVIEW_ADMIN_ORIGINS` (or `NEXT_PUBLIC_PREVIEW_FRAME_ANCESTORS`) | current origin | Comma-separated admin origins accepted by preview `postMessage` origin checks. Required when admin and user app are on different origins. |
| `PREVIEW_FRAME_ANCESTORS` (or `NEXT_PUBLIC_PREVIEW_FRAME_ANCESTORS`) | `'self' http://localhost:3005` | CSP `frame-ancestors` allow-list for `/dashboard-access-preview`. |
| `NEXT_PUBLIC_CENTRAL_HUB_URL` (fallback `NEXT_PUBLIC_MCOM_SOLUTIONS_URL`) | — (local dev `http://localhost:3000`; production/VPS `https://www.centralhubsolution.com`) | Central Hub/account app base URL. The Contact Account Manager link is built as `${base}/dashboard/account-manager`; no domain is hardcoded in app code. `next.config.ts` also emits the full `NEXT_PUBLIC_ACCOUNT_MANAGER_URL` into the build. |

Worst-case staleness when LISTEN/NOTIFY is working: invalidation is effectively immediate after
commit (next request reloads snapshot); local save primes cache immediately. If listener is
disabled/unavailable: API state may be stale up to `DASHBOARD_ACCESS_CACHE_TTL_MS` (15s); an
already-open dashboard tab also relies on its 30s poll / focus / route refresh (5s stale gate),
so immediate revocation for an idle open tab is bounded by those windows.

## 6. Tests and verification commands

```bash
pnpm --filter @mcom/dashboard-access build
cd apps/api && pnpm test -- src/resources/dashboard-access --runInBand
cd apps/api && pnpm test -- --runInBand
cd apps/api && ../../node_modules/.bin/nest build
cd apps/web && ../../node_modules/.bin/tsc --noEmit -p tsconfig.json
cd apps/web && NODE_OPTIONS=--max_old_space_size=4096 ../../node_modules/.bin/next build
# Verify the env-driven account-manager URL is present in the built client bundle:
grep -R "http://localhost:3000/dashboard/account-manager" apps/web/.next/static
# Playwright (requires API + web running, seeded admin/business/customer test credentials)
cd apps/web && PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=<optional chrome path> \
  NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api/v1 \
  NEXT_PUBLIC_CENTRAL_HUB_URL=http://localhost:3000 \
  ../../node_modules/.bin/playwright test e2e/dashboard-access.spec.ts
```

E2E credentials can be overridden with `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`,
`E2E_BUSINESS_EMAIL`, `E2E_BUSINESS_PASSWORD`, `E2E_CUSTOMER_EMAIL`,
`E2E_CUSTOMER_PASSWORD`. Local verification used `admin@centralhubsolution.com`,
`business2@example.com`, `participant1@example.com` (test users’ passwords were reset locally
for verification; no seed changes were committed).

## 7. Rollout / rollback

1. Run API migration (`pnpm --filter @mcom/api migration:run` or deploy migration) — default all
   pages enabled.
2. Deploy shared catalog + API (including guard/cache/listener) before exposing admin writes.
3. Deploy user runtime/navigation gates + isolated preview route before admins use switches.
4. Deploy admin UI `/admin/dashboard-access` last; configure env vars above; verify health and
   `/api/v1/dashboard-access/me` for each audience.
5. Rollback: turn items back on via admin UI (audited). Code rollback order: hide/disable admin
   UI first, then frontend gate, then API guard; never leave admin switches advertised while API
   enforcement is removed.

## 8. Repository integrity / security remediation

During the repository/build integrity audit, injected malicious obfuscated payloads were found
and removed:

- `init`, `apps/api/init`, `apps/web/init` contained an obfuscated appended payload after a benign
  stub. All three `init` files were deleted, and `node init &&` was removed from the root,
  API, and web `package.json` scripts (`dev`, `build`, `start`, `start:dev`, `start:debug`,
  `start:prod`).
- `apps/web/postcss.config.mjs` had an obfuscated payload appended to the PostCSS config; it was
  restored to the clean Tailwind PostCSS config from a known-good commit (`d5059307`).
- Stale `.tmp`/`.turbo` directories and build logs were removed before rebuilding cleanly.
- `apps/api/src/resources/dashboard-access/repo-integrity.spec.ts` asserts no `node init`/lifecycle
  dropper scripts, no `init` files, no obfuscated config payloads/remote loaders, and no weakened
  `.gitignore` env-negation rules. `.gitignore` rules were inspected; no `.env` unignore rule
  was added.
- Because the malicious `init`/PostCSS payloads may have executed in prior local/team builds
  before removal, treat local/CI/deployment secrets (including `JWT_SECRET`, DB passwords, API
  keys, webhook secrets, and OAuth secrets) as potentially exposed: rotate them, audit host
  persistence (cron/systemd/shell/PM2) and clean caches before deploying this clean build.

## 9. Follow-ups / assumptions

- Staff, Partner and Network consoles (`/staff/dashboard`, `/plaque-user`) are outside this
  feature’s two audiences and retain existing behavior; extending the catalog to them would
  require separate catalogs and explicit product decisions.
- The seeded local test database had existing business/participant rows; their passwords/flags
  were adjusted only in the local verification database.
- If admin and user apps are served from separate origins, set both
  `NEXT_PUBLIC_DASHBOARD_PREVIEW_ADMIN_ORIGINS` (user app) and `PREVIEW_FRAME_ANCESTORS` (user app
  CSP) to the admin origin.
- `NEXT_PUBLIC_CENTRAL_HUB_URL` is a build-time Next.js public env var; rebuild the web app when
  switching between local (`http://localhost:3000`) and production (`https://www.centralhubsolution.com`)
  Central Hub/account app URLs and verify the Contact Account Manager href in the built bundle.
