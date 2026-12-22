import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  canAccessPage,
  getPageNode,
  resolveAudience,
} from "@mcom/dashboard-access";
import { IS_PUBLIC_KEY } from "../../common/decorators/public.decorator";
import { Role } from "../../common/role.enum";
import { DASHBOARD_PAGE_KEY } from "./decorators/require-dashboard-page.decorator";
import { DashboardAccessService } from "./dashboard-access.service";

@Injectable()
export class DashboardAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly dashboardAccessService: DashboardAccessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const pageKeys = this.reflector.getAllAndOverride<string[]>(
      DASHBOARD_PAGE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!pageKeys || pageKeys.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) return true;

    // Admin accounts (and admin console APIs) are never governed by audience switches.
    if (user.role === Role.Admin) return true;

    const surface = resolveAudience(user.role);
    if (!surface) {
      // Unsupported role: leave normal role/ownership guards in charge.
      return true;
    }

    const pageKey = pageKeys.find((key) => Boolean(getPageNode(surface, key)));
    if (!pageKey) {
      // Key does not exist for this audience; do not block shared endpoints.
      return true;
    }

    const snapshot = await this.dashboardAccessService.getSurfaceSnapshot(
      surface,
    );
    const allowed = canAccessPage(surface, snapshot.states, pageKey);
    if (!allowed) {
      throw new ForbiddenException({
        message: "This page is currently unavailable.",
        code: "DASHBOARD_PAGE_DISABLED",
        details: { pageKey },
      });
    }
    return true;
  }
}
