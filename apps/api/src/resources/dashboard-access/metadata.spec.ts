import * as fs from "fs";
import * as path from "path";
import { ForbiddenException } from "@nestjs/common";
import { ROLES_KEY } from "../../common/decorators/roles.decorator";
import { Role } from "../../common/role.enum";
import { GlobalExceptionFilter } from "../../common/filters/global-exception.filter";
import { getPageNode } from "@mcom/dashboard-access";
import { AdminDashboardAccessController } from "./admin-dashboard-access.controller";

const API_SRC = path.resolve(__dirname, "../..");

function walk(dir: string, result: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, result);
    else if (entry.isFile()) result.push(full);
  }
  return result;
}

describe("dashboard access metadata and guard order", () => {
  it("decorates page-exclusive controllers/handlers across feature areas with valid catalog keys", () => {
    const controllerFiles = walk(API_SRC).filter((file) =>
      file.endsWith(".controller.ts"),
    );
    const keys: Array<{ key: string; file: string }> = [];
    for (const file of controllerFiles) {
      const source = fs.readFileSync(file, "utf8");
      for (const match of source.matchAll(/RequireDashboardPage\(([^)]*)\)/g)) {
        for (const literal of match[1].matchAll(/["']([^"']+)["']/g)) {
          keys.push({ key: literal[1], file });
        }
      }
    }
    expect(keys.length).toBeGreaterThanOrEqual(20);
    for (const { key } of keys) {
      const exists =
        Boolean(getPageNode("business", key)) || Boolean(getPageNode("customer", key));
      expect({ key, exists }).toEqual({ key, exists: true });
    }
    const filesWithDecorators = new Set(keys.map((entry) => path.basename(entry.file)));
    expect(filesWithDecorators.has("campaign.controller.ts")).toBe(true);
    expect(filesWithDecorators.has("deal.controller.ts")).toBe(true);
    expect(filesWithDecorators.has("staff.controller.ts")).toBe(true);
    expect(filesWithDecorators.has("participant-stamp.controller.ts")).toBe(true);
    expect(filesWithDecorators.has("participant.controller.ts")).toBe(true);
    expect(filesWithDecorators.has("business-stamp.controller.ts")).toBe(true);
    expect(filesWithDecorators.has("wishlist.controller.ts")).toBe(true);
    expect(filesWithDecorators.has("qr-plaques.controller.ts")).toBe(true);
  });

  it("restricts admin dashboard-access endpoints to platform admins", () => {
    const roles = Reflect.getMetadata(ROLES_KEY, AdminDashboardAccessController);
    expect(roles).toEqual([Role.Admin]);
  });

  it("preserves typed error codes and structured details through the global exception filter", () => {
    const json = jest.fn();
    const status = jest.fn(() => ({ json }));
    const host = {
      switchToHttp: () => ({ getResponse: () => ({ status }) }),
    } as any;
    const filter = new GlobalExceptionFilter();
    filter.catch(
      new ForbiddenException({
        message: "This page is currently unavailable.",
        code: "DASHBOARD_PAGE_DISABLED",
        details: { pageKey: "business.deals" },
      }),
      host,
    );
    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        code: "DASHBOARD_PAGE_DISABLED",
        details: { pageKey: "business.deals" },
      }),
    );
  });

  it("orders global guards: authentication -> role/entitlement -> tenant -> dashboard access", () => {
    const source = fs.readFileSync(path.join(API_SRC, "app.module.ts"), "utf8");
    const positions = [
      "useClass: JwtAuthGuard",
      "useClass: RolesGuard",
      "useClass: MembershipGuard",
      "useClass: CapabilitiesGuard",
      "useClass: TenantOwnershipGuard",
      "useClass: DashboardAccessGuard",
    ].map((needle) => source.indexOf(needle));
    for (const position of positions) expect(position).toBeGreaterThan(-1);
    for (let i = 1; i < positions.length; i += 1) {
      expect(positions[i]).toBeGreaterThan(positions[i - 1]);
    }
  });
});
