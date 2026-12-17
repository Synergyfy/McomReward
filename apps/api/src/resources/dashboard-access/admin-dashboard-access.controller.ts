import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { Role } from "../../common/role.enum";
import { User } from "../../common/interfaces/user.interface";
import { DashboardAccessService } from "./dashboard-access.service";
import {
  AuditQueryDto,
  PreviewDashboardAccessDto,
  SaveDashboardAccessDto,
} from "./dto/dashboard-access.dto";

@ApiTags("Admin Dashboard Access")
@ApiBearerAuth()
@Roles(Role.Admin)
@Controller("admin/dashboard-access")
export class AdminDashboardAccessController {
  constructor(private readonly dashboardAccessService: DashboardAccessService) {}

  @Get()
  async getSnapshot() {
    return this.dashboardAccessService.getAdminSnapshot();
  }

  @Post("preview")
  async preview(@Body() dto: PreviewDashboardAccessDto) {
    return this.dashboardAccessService.previewChanges(dto.changes);
  }

  @Put()
  async save(@Body() dto: SaveDashboardAccessDto, @CurrentUser() user: User) {
    return this.dashboardAccessService.saveChanges(dto, user as any);
  }

  @Get("audit")
  async audit(@Query() query: AuditQueryDto) {
    return this.dashboardAccessService.getAuditLogs(query);
  }

  @Post("preview-token")
  async previewToken(@CurrentUser() user: User) {
    return this.dashboardAccessService.mintPreviewToken(user as any);
  }
}
