import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { resolveAudience } from "@mcom/dashboard-access";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { User } from "../../common/interfaces/user.interface";
import { DashboardAccessService } from "./dashboard-access.service";
import { VerifyPreviewTokenDto } from "./dto/dashboard-access.dto";

@ApiTags("Dashboard Access")
@Controller("dashboard-access")
export class DashboardAccessController {
  constructor(private readonly dashboardAccessService: DashboardAccessService) {}

  @Get("me")
  @ApiBearerAuth()
  async me(@CurrentUser() user: User) {
    const surface = resolveAudience(user?.role);
    if (!surface) {
      throw new ForbiddenException({
        message: "This dashboard audience is not supported for your account.",
        code: "UNSUPPORTED_ROLE",
        details: { role: user?.role ?? null },
      });
    }
    return this.dashboardAccessService.getSurfaceSnapshot(surface);
  }

  @Public()
  @Post("preview/verify")
  async verifyPreviewToken(@Body() dto: VerifyPreviewTokenDto) {
    return this.dashboardAccessService.verifyPreviewToken(dto.token);
  }
}
