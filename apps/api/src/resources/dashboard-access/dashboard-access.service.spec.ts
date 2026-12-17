import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { jwtVerify, SignJWT } from "jose";
import {
  CATALOG_VERSION,
  type DashboardAccessState,
} from "@mcom/dashboard-access";
import { DashboardAccessService } from "./dashboard-access.service";
import { DashboardAccessControl } from "./entities/dashboard-access-control.entity";
import { DashboardAccessAuditLog } from "./entities/dashboard-access-audit-log.entity";
import { DashboardAccessStateEntity } from "./entities/dashboard-access-state.entity";
import { DashboardAccessController } from "./dashboard-access.controller";

function stateKey(surface: string, entityType: string, entityKey: string) {
  return `${surface}|${entityType}|${entityKey}`;
}

class FakeDatabase {
  control: any = {
    id: "global",
    version: 0,
    updatedBy: null,
    updatedByName: null,
    updatedByEmail: null,
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  };
  states = new Map<string, any>();
  audits: any[] = [];
  notifications: Array<{ channel: string; payload: string }> = [];
  failTransactions = false;
  transactionCount = 0;
  cacheLoadCount = 0;

  async transaction(isolation: string, callback: (manager: any) => Promise<any>) {
    if (isolation !== "REPEATABLE READ") {
      throw new Error(`Unexpected isolation level: ${isolation}`);
    }
    this.transactionCount += 1;
    const snapshot = {
      control: { ...this.control },
      states: new Map(Array.from(this.states.entries()).map(([key, value]) => [key, { ...value }])),
      audits: this.audits.map((entry) => ({ ...entry })),
    };
    const manager = {
      getRepository: (entity: any) => {
        if (entity === DashboardAccessControl) {
          return {
            findOne: async () => {
              if (this.failTransactions) throw new Error("db down");
              return { ...this.control };
            },
          };
        }
        if (entity === DashboardAccessStateEntity) {
          return {
            find: async () => {
              if (this.failTransactions) throw new Error("db down");
              return Array.from(this.states.values()).map((state) => ({ ...state }));
            },
          };
        }
        if (entity === DashboardAccessAuditLog) {
          return {
            create: (value: any) => ({ ...value }),
            save: async (value: any) => {
              const saved = {
                ...value,
                id: `audit-${this.audits.length + 1}`,
                createdAt: value.createdAt ?? new Date(),
              };
              this.audits.push(saved);
              return saved;
            },
            findAndCount: async ({ skip, take }: any) => {
              const sorted = [...this.audits].sort((a, b) => b.version - a.version);
              return [sorted.slice(skip, skip + take), sorted.length];
            },
          };
        }
        throw new Error("Unexpected repository");
      },
      createQueryBuilder: () => {
        const qb: any = {
          setLock: () => qb,
          where: () => qb,
          getOne: async () => {
            if (this.failTransactions) throw new Error("db down");
            return { ...this.control };
          },
        };
        return qb;
      },
      query: async (sql: string, params: any[]) => {
        if (this.failTransactions) throw new Error("db down");
        if (sql.includes('FROM "admins"')) {
          return [{ name: "Admin User", email: "admin@example.com" }];
        }
        if (sql.includes('INSERT INTO "dashboard_access_states"')) {
          const [surface, entityType, entityKey, enabled, updatedBy, updatedAt] = params;
          this.states.set(stateKey(surface, entityType, entityKey), {
            surface,
            entityType,
            entityKey,
            enabled,
            updatedBy,
            updatedAt,
          });
          return [];
        }
        if (sql.includes('UPDATE "dashboard_access_control"')) {
          const [version, updatedBy, updatedByName, updatedByEmail, updatedAt, id] = params;
          if (id !== "global") throw new Error("unexpected control id");
          this.control = {
            ...this.control,
            version,
            updatedBy,
            updatedByName,
            updatedByEmail,
            updatedAt,
          };
          return [];
        }
        if (sql.includes("pg_notify")) {
          this.notifications.push({ channel: params[0], payload: params[1] });
          return [];
        }
        throw new Error(`Unhandled query: ${sql}`);
      },
    };
    try {
      return await callback(manager);
    } catch (error) {
      // Roll back on error to mimic a transaction.
      this.control = snapshot.control;
      this.states = snapshot.states;
      this.audits = snapshot.audits;
      throw error;
    }
  }
}

function createService(db: FakeDatabase, options?: { ttlMs?: string; secret?: string }) {
  const config = {
    get: (key: string) => {
      if (key === "DASHBOARD_ACCESS_CACHE_TTL_MS") return options?.ttlMs ?? "15000";
      if (key === "jwt.secret") return options?.secret ?? "test-secret";
      return undefined;
    },
  };
  const auditRepository = {
    findAndCount: async ({ skip, take }: any) => {
      const sorted = [...db.audits].sort((a, b) => b.version - a.version);
      return [sorted.slice(skip, skip + take), sorted.length];
    },
  };
  const service = new DashboardAccessService(
    db as any,
    config as any,
    auditRepository as any,
  );
  // Wrap loadFreshSnapshot to count cache loads.
  const originalLoad = service.loadFreshSnapshot.bind(service);
  service.loadFreshSnapshot = async () => {
    db.cacheLoadCount += 1;
    return originalLoad();
  };
  return service;
}

describe("DashboardAccessService", () => {
  let db: FakeDatabase;
  let service: DashboardAccessService;

  beforeEach(() => {
    db = new FakeDatabase();
    service = createService(db);
  });

  it("returns default-on snapshots per audience (missing rows mean enabled)", async () => {
    const snapshot = await service.getSurfaceSnapshot("business");
    expect(snapshot).toEqual({
      surface: "business",
      version: 0,
      catalogVersion: CATALOG_VERSION,
      states: [],
    });
    expect(await service.getAdminSnapshot()).toMatchObject({
      version: 0,
      catalogVersion: CATALOG_VERSION,
      states: [],
    });
  });

  it("coalesces concurrent cache misses, caches successes, invalidates and fails closed on errors", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const originalLoad = db.transaction.bind(db);
    let loadCalls = 0;
    db.transaction = async (isolation: string, callback: (manager: any) => Promise<any>) => {
      loadCalls += 1;
      await gate;
      return originalLoad(isolation, callback);
    };

    const first = service.getSurfaceSnapshot("business");
    const second = service.getSurfaceSnapshot("business");
    release();
    const [a, b] = await Promise.all([first, second]);
    expect(a.version).toBe(0);
    expect(b.version).toBe(0);
    expect(loadCalls).toBe(1);

    // Cached snapshot is served without hitting the database.
    await service.getSurfaceSnapshot("business");
    expect(loadCalls).toBe(1);

    // Invalidate simulates LISTEN/NOTIFY invalidation after another instance writes.
    db.control.version = 5;
    expect((await service.getSurfaceSnapshot("business")).version).toBe(0);
    service.invalidateCache();
    expect((await service.getSurfaceSnapshot("business")).version).toBe(5);

    // Database failure fails closed with 503 and is never cached.
    db.failTransactions = true;
    service.invalidateCache();
    await expect(service.getSurfaceSnapshot("business")).rejects.toMatchObject({
      status: 503,
      response: expect.objectContaining({ code: "DASHBOARD_ACCESS_UNAVAILABLE" }),
    });
    db.failTransactions = false;
    expect((await service.getSurfaceSnapshot("business")).version).toBe(5);
  });

  it("honours configurable cache TTL as a bounded fallback", async () => {
    const ttlService = createService(db, { ttlMs: "10" });
    await ttlService.getSurfaceSnapshot("business");
    const firstLoads = db.cacheLoadCount;
    await ttlService.getSurfaceSnapshot("business");
    expect(db.cacheLoadCount).toBe(firstLoads);
    await new Promise((resolve) => setTimeout(resolve, 25));
    await ttlService.getSurfaceSnapshot("business");
    expect(db.cacheLoadCount).toBe(firstLoads + 1);
    expect(ttlService.getCacheTtlMs()).toBe(10);
  });

  it("validates proposed changes and preserves typed error codes/details", async () => {
    await expect(
      service.previewChanges([
        {
          surface: "customer",
          entityType: "page",
          entityKey: "business.deals",
          enabled: false,
        },
      ]),
    ).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({
        code: "SURFACE_MISMATCH",
        details: expect.objectContaining({ pageKey: "business.deals" }),
      }),
    });
    await expect(
      service.previewChanges([
        {
          surface: "business",
          entityType: "page",
          entityKey: "business.home",
          enabled: false,
        },
      ]),
    ).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({
        code: "CORE_ACCESS_LOCKED",
        details: expect.objectContaining({ pageKey: "business.home" }),
      }),
    });
  });

  it("previews impact without mutating state", async () => {
    const result = await service.previewChanges([
      {
        surface: "business",
        entityType: "section",
        entityKey: "business.section.deals",
        enabled: false,
      },
    ]);
    expect(result.rawChanges).toHaveLength(1);
    expect(result.impact.newlyHiddenCount).toBe(4);
    expect(db.control.version).toBe(0);
    expect(db.states.size).toBe(0);
    expect(db.audits).toHaveLength(0);
  });

  it("saves atomically with audit, version increment, pg_notify inside the transaction and immediate cache priming", async () => {
    await service.getSurfaceSnapshot("business");
    const result = await service.saveChanges(
      {
        expectedVersion: 0,
        catalogVersion: CATALOG_VERSION,
        changes: [
          {
            surface: "business",
            entityType: "section",
            entityKey: "business.section.deals",
            enabled: false,
          },
          {
            surface: "customer",
            entityType: "page",
            entityKey: "customer.wishlist",
            enabled: false,
          },
        ],
      },
      { id: "admin-1", email: "admin@example.com", role: "Admin" },
    );

    expect(result.changed).toBe(true);
    expect(result.version).toBe(1);
    expect(result.rawChanges).toHaveLength(2);
    expect(result.impact.newlyHiddenCount).toBe(5);
    expect(result.impact.newlyAvailableCount).toBe(0);
    expect(result.audit?.version).toBe(1);
    expect(result.audit?.actorName).toBe("Admin User");
    expect(result.audit?.actorEmail).toBe("admin@example.com");
    expect(result.audit?.catalogVersion).toBe(CATALOG_VERSION);
    expect(db.control.version).toBe(1);
    expect(db.states.get(stateKey("business", "section", "business.section.deals"))?.enabled).toBe(false);
    expect(db.states.get(stateKey("customer", "page", "customer.wishlist"))?.enabled).toBe(false);
    expect(db.notifications).toHaveLength(1);
    expect(db.notifications[0].channel).toBe("dashboard_access_changed");
    expect(JSON.parse(db.notifications[0].payload)).toMatchObject({ version: 1 });

    // Cache was primed immediately after local save (no extra load).
    const loadsAfterSave = db.cacheLoadCount;
    const snapshot = await service.getSurfaceSnapshot("customer");
    expect(snapshot.version).toBe(1);
    expect(snapshot.states).toContainEqual(
      expect.objectContaining({
        surface: "customer",
        entityType: "page",
        entityKey: "customer.wishlist",
        enabled: false,
      }),
    );
    expect(db.cacheLoadCount).toBe(loadsAfterSave);
  });

  it("does not increment version or write audit for no-op saves", async () => {
    const before = db.transactionCount;
    const result = await service.saveChanges(
      {
        expectedVersion: 0,
        catalogVersion: CATALOG_VERSION,
        changes: [
          {
            surface: "business",
            entityType: "page",
            entityKey: "business.deals",
            enabled: true,
          },
        ],
      },
      { id: "admin-1", email: "admin@example.com" },
    );
    expect(result.changed).toBe(false);
    expect(result.version).toBe(0);
    expect(db.control.version).toBe(0);
    expect(db.states.size).toBe(0);
    expect(db.audits).toHaveLength(0);
    expect(db.notifications).toHaveLength(0);
    expect(db.transactionCount).toBe(before + 1);
  });

  it("rejects stale expectedVersion with 409 and leaves both audiences untouched (atomic)", async () => {
    await service.saveChanges(
      {
        expectedVersion: 0,
        catalogVersion: CATALOG_VERSION,
        changes: [
          {
            surface: "business",
            entityType: "page",
            entityKey: "business.deals",
            enabled: false,
          },
        ],
      },
      { id: "admin-1", email: "admin@example.com" },
    );
    const beforeStates = JSON.stringify(Array.from(db.states.entries()));

    await expect(
      service.saveChanges(
        {
          expectedVersion: 0,
          catalogVersion: CATALOG_VERSION,
          changes: [
            {
              surface: "business",
              entityType: "page",
              entityKey: "business.customers",
              enabled: false,
            },
            {
              surface: "customer",
              entityType: "page",
              entityKey: "customer.wallet",
              enabled: false,
            },
          ],
        },
        { id: "admin-2", email: "other@example.com" },
      ),
    ).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({
        code: "VERSION_CONFLICT",
        details: expect.objectContaining({ currentVersion: 1, expectedVersion: 0 }),
      }),
    });

    expect(JSON.stringify(Array.from(db.states.entries()))).toBe(beforeStates);
    expect(db.control.version).toBe(1);
    expect(db.audits).toHaveLength(1);
    expect(db.notifications).toHaveLength(1);
  });

  it("rejects catalog version mismatch with 409", async () => {
    await expect(
      service.saveChanges(
        {
          expectedVersion: 0,
          catalogVersion: "v1-stale",
          changes: [
            {
              surface: "business",
              entityType: "page",
              entityKey: "business.deals",
              enabled: false,
            },
          ],
        },
        { id: "admin-1", email: "admin@example.com" },
      ),
    ).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({
        code: "CATALOG_VERSION_MISMATCH",
        details: expect.objectContaining({
          currentCatalogVersion: CATALOG_VERSION,
        }),
      }),
    });
    expect(db.control.version).toBe(0);
  });

  it("returns paginated audit logs with actor and impact summary", async () => {
    for (let version = 0; version < 3; version += 1) {
      await service.saveChanges(
        {
          expectedVersion: version,
          catalogVersion: CATALOG_VERSION,
          changes: [
            {
              surface: "business",
              entityType: "page",
              entityKey: "business.deals",
              enabled: version % 2 === 0 ? false : true,
            },
          ],
        },
        { id: "admin-1", email: "admin@example.com" },
      );
    }
    const page = await service.getAuditLogs({ page: 1, limit: 2 });
    expect(page.total).toBe(3);
    expect(page.data).toHaveLength(2);
    expect(page.data[0].version).toBe(3);
    expect(page.data[1].version).toBe(2);
    expect(page.data[0].actorName).toBe("Admin User");
    expect((page.data[0].effectiveSummary as any).newlyHiddenCount).toBe(4);
    expect((page.data[1].effectiveSummary as any).newlyAvailableCount).toBe(4);
  });

  it("mints and verifies short-lived, derived-secret, audience-restricted preview tokens", async () => {
    const minted = await service.mintPreviewToken({
      id: "admin-1",
      email: "admin@example.com",
      role: "Admin",
    });
    expect(minted.token).toBeTruthy();
    expect(minted.expiresInSeconds).toBe(300);
    const verified = await service.verifyPreviewToken(minted.token);
    expect(verified.valid).toBe(true);

    // Normal JWT secret must not validate preview tokens.
    await expect(
      jwtVerify(minted.token, new TextEncoder().encode("test-secret"), {
        algorithms: ["HS256"],
      }),
    ).rejects.toThrow();

    // Normal access token signed with the app secret must not verify as a preview token.
    const normalToken = await new SignJWT({ role: "Admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("admin-1")
      .setIssuer("mcom-rewards-api")
      .setAudience("mcom-rewards-api")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(new TextEncoder().encode("test-secret"));
    await expect(service.verifyPreviewToken(normalToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    // Tampered token fails.
    const tampered = `${minted.token.slice(0, -2)}aa`;
    await expect(service.verifyPreviewToken(tampered)).rejects.toMatchObject({
      status: 401,
      response: expect.objectContaining({ code: "PREVIEW_TOKEN_INVALID" }),
    });
  });

  it("derives /me audience from the authenticated role and rejects unsupported roles", async () => {
    const calls: string[] = [];
    const mockService = {
      getSurfaceSnapshot: async (surface: string) => {
        calls.push(surface);
        return { surface, version: 0, catalogVersion: CATALOG_VERSION, states: [] };
      },
    };
    const controller = new DashboardAccessController(mockService as any);
    await expect(controller.me({ id: "b1", role: "Business" as any })).resolves.toMatchObject({
      surface: "business",
    });
    await expect(controller.me({ id: "p1", role: "Participant" as any })).resolves.toMatchObject({
      surface: "customer",
    });
    expect(calls).toEqual(["business", "customer"]);
    await expect(controller.me({ id: "a1", role: "Admin" as any })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(controller.me({ id: "s1", role: "Staff" as any })).rejects.toMatchObject({
      response: expect.objectContaining({ code: "UNSUPPORTED_ROLE" }),
    });
  });
});
