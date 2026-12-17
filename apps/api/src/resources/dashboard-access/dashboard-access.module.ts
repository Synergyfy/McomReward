import { Global, Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { DashboardAccessAuditLog } from "./entities/dashboard-access-audit-log.entity";
import { DashboardAccessControl } from "./entities/dashboard-access-control.entity";
import { DashboardAccessStateEntity } from "./entities/dashboard-access-state.entity";
import { DashboardAccessController } from "./dashboard-access.controller";
import { AdminDashboardAccessController } from "./admin-dashboard-access.controller";
import { DashboardAccessService } from "./dashboard-access.service";
import { DashboardAccessGuard } from "./dashboard-access.guard";
import { DashboardAccessListenerService } from "./dashboard-access.listener.service";

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      DashboardAccessControl,
      DashboardAccessStateEntity,
      DashboardAccessAuditLog,
    ]),
  ],
  controllers: [DashboardAccessController, AdminDashboardAccessController],
  providers: [
    DashboardAccessService,
    DashboardAccessGuard,
    DashboardAccessListenerService,
  ],
  exports: [DashboardAccessService, DashboardAccessGuard],
})
export class DashboardAccessModule {}
