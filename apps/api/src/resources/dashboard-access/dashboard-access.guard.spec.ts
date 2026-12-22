import { ForbiddenException } from "@nestjs/common";
import { Role } from "../../common/role.enum";
import { IS_PUBLIC_KEY } from "../../common/decorators/public.decorator";
import { DASHBOARD_PAGE_KEY } from "./decorators/require-dashboard-page.decorator";
import { DashboardAccessGuard } from "./dashboard-access.guard";

function makeContext(user: any) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as any;
}

function makeGuard(options: {
  isPublic?: boolean;
  pageKeys?: string[] | null;
  states?: any[];
}) {
  const reflector = {
    getAllAndOverride: (key: string) => {
      if (key === IS_PUBLIC_KEY) return Boolean(options.isPublic);
      if (key === DASHBOARD_PAGE_KEY) return options.pageKeys ?? undefined;
      return undefined;
    },
  };
  const service = {
    getSurfaceSnapshot: jest.fn(async (surface: string) => ({
      surface,
      version: 1,
      catalogVersion: "test",
      states: options.states ?? [],
    })),
  };
  const guard = new DashboardAccessGuard(reflector as any, service as any);
  return { guard, service };
}

describe("DashboardAccessGuard", () => {
  it("skips public routes and undecorated endpoints", async () => {
    const publicGuard = makeGuard({ isPublic: true, pageKeys: ["business.deals"] });
    await expect(publicGuard.guard.canActivate(makeContext({ role: Role.Business }))).resolves.toBe(true);
    expect(publicGuard.service.getSurfaceSnapshot).not.toHaveBeenCalled();

    const sharedGuard = makeGuard({ pageKeys: null });
    await expect(sharedGuard.guard.canActivate(makeContext({ role: Role.Business }))).resolves.toBe(true);
    expect(sharedGuard.service.getSurfaceSnapshot).not.toHaveBeenCalled();
  });

  it("allows admin accounts without checking audience switches", async () => {
    const { guard, service } = makeGuard({ pageKeys: ["business.deals"] });
    await expect(guard.canActivate(makeContext({ role: Role.Admin }))).resolves.toBe(true);
    expect(service.getSurfaceSnapshot).not.toHaveBeenCalled();
  });

  it("skips keys that do not belong to the derived audience (shared endpoints stay usable)", async () => {
    const { guard, service } = makeGuard({ pageKeys: ["customer.wallet"] });
    await expect(guard.canActivate(makeContext({ role: Role.Business }))).resolves.toBe(true);
    expect(service.getSurfaceSnapshot).not.toHaveBeenCalled();

    const unsupported = makeGuard({ pageKeys: ["business.deals"] });
    await expect(unsupported.guard.canActivate(makeContext({ role: Role.Staff }))).resolves.toBe(true);
    expect(unsupported.service.getSurfaceSnapshot).not.toHaveBeenCalled();
  });

  it("selects the matching key for the server-derived audience on multi-audience endpoints", async () => {
    const { guard, service } = makeGuard({
      pageKeys: ["business.partner-rewards", "customer.partner-rewards"],
      states: [
        {
          surface: "customer",
          entityType: "page",
          entityKey: "customer.partner-rewards",
          enabled: false,
        },
      ],
    });
    await expect(guard.canActivate(makeContext({ role: Role.Business }))).resolves.toBe(true);
    await expect(guard.canActivate(makeContext({ role: Role.Participant }))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(service.getSurfaceSnapshot).toHaveBeenCalledWith("business");
    expect(service.getSurfaceSnapshot).toHaveBeenCalledWith("customer");
  });

  it("denies with typed 403 DASHBOARD_PAGE_DISABLED and details.pageKey when section/page gates are off", async () => {
    const sectionGuard = makeGuard({
      pageKeys: ["business.deals.create"],
      states: [
        {
          surface: "business",
          entityType: "section",
          entityKey: "business.section.deals",
          enabled: false,
        },
      ],
    });
    try {
      await sectionGuard.guard.canActivate(makeContext({ role: Role.Business }));
      throw new Error("expected denial");
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getStatus()).toBe(403);
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: "DASHBOARD_PAGE_DISABLED",
        details: { pageKey: "business.deals.create" },
      });
    }

    const parentGuard = makeGuard({
      pageKeys: ["business.staff.add"],
      states: [
        {
          surface: "business",
          entityType: "page",
          entityKey: "business.staff",
          enabled: false,
        },
      ],
    });
    await expect(
      parentGuard.guard.canActivate(makeContext({ role: Role.Business })),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: "DASHBOARD_PAGE_DISABLED",
        details: { pageKey: "business.staff.add" },
      }),
    });
  });

  it("allows enabled pages and ignores rogue rows for core pages", async () => {
    const enabledGuard = makeGuard({ pageKeys: ["business.deals"] });
    await expect(
      enabledGuard.guard.canActivate(makeContext({ role: Role.Business })),
    ).resolves.toBe(true);

    const coreGuard = makeGuard({
      pageKeys: ["business.home"],
      states: [
        {
          surface: "business",
          entityType: "page",
          entityKey: "business.home",
          enabled: false,
        },
      ],
    });
    await expect(
      coreGuard.guard.canActivate(makeContext({ role: Role.Business })),
    ).resolves.toBe(true);
  });

  it("propagates 503 fail-closed errors from the snapshot service", async () => {
    const reflector = {
      getAllAndOverride: (key: string) => {
        if (key === IS_PUBLIC_KEY) return false;
        if (key === DASHBOARD_PAGE_KEY) return ["business.deals"];
        return undefined;
      },
    };
    const service = {
      getSurfaceSnapshot: jest.fn(async () => {
        throw new Error("unavailable");
      }),
    };
    const guard = new DashboardAccessGuard(reflector as any, service as any);
    await expect(
      guard.canActivate(makeContext({ role: Role.Business })),
    ).rejects.toThrow("unavailable");
  });
});
