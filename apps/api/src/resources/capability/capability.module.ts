import { Module, forwardRef } from "@nestjs/common";
import { CapabilityService } from "./capability.service";
import { PlansModule } from "../plans/plans.module";
import { CampaignModule } from "../campaign/campaign.module";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PointHistory } from "../participant-campaign-balance/entities/point-history.entity";
import { Staff } from "../staff/entities/staff.entity";
import { BusinessPointPackage } from "../point-package/entities/business-point-package.entity";
import { BusinessStampPackage } from "../stamp/entities/business-stamp-package.entity";
import { BusinessModule } from "../business/business.module";
import { AccessPassModule } from "../access-passes/access-pass.module";

@Module({
  imports: [
    PlansModule,
    forwardRef(() => CampaignModule),
    TypeOrmModule.forFeature([
      PointHistory,
      Staff,
      BusinessPointPackage,
      BusinessStampPackage,
    ]),
    forwardRef(() => BusinessModule),
    AccessPassModule,
  ],
  providers: [CapabilityService],
  exports: [CapabilityService],
})
export class CapabilityModule {}
