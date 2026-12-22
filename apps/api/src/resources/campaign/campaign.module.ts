import { Module } from "@nestjs/common";
import { CampaignService } from "./campaign.service";
import { CampaignController } from "./campaign.controller";
import { BusinessCampaignController } from "./business-campaign.controller";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Campaign } from "./entities/campaign.entity";
import { Business } from "../business/entities/business.entity";
import { Reward } from "../rewards/entities/reward.entity";
import { PointHistory } from "../participant-campaign-balance/entities/point-history.entity";
import { Participant } from "../participant/entities/participant.entity";
import { BusinessCampaign } from "./entities/business-campaign.entity";
import { BusinessReward } from "../rewards/entities/business-reward.entity";
import { Staff } from "../staff/entities/staff.entity";
import { WishlistAggregate } from "../wishlist/entities/wishlist-aggregate.entity";
import { WishlistItem } from "../wishlist/entities/wishlist-item.entity";
import { Plan } from "../plans/entities/plan.entity";
import { PlanVariant } from "../plans/entities/plan-variant.entity";
import { AccessPassPlan } from "../access-passes/entities/access-pass-plan.entity";
import { ParticipantCampaignBalance } from "../participant-campaign-balance/entities/participant-campaign-balance.entity";
import { MailModule } from "../../mail/mail.module";
import { CapabilityModule } from "../capability/capability.module";
import { forwardRef } from "@nestjs/common";
import { TierProgressionModule } from "../tier-progression/tier-progression.module";
import { PlanSubscription } from "../plans/entities/plan-subscription.entity";
import { PartnerIssuanceMetricsModule } from "../partner-rewards/partner-issuance-metrics.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Campaign,
      Business,
      Reward,
      PointHistory,
      Participant,
      BusinessCampaign,
      BusinessReward,
      Staff,
      WishlistAggregate,
      WishlistItem,
      Plan,
      PlanVariant,
      AccessPassPlan,
      ParticipantCampaignBalance,
      PlanSubscription,
    ]),
    MailModule,
    forwardRef(() => CapabilityModule),
    forwardRef(() => TierProgressionModule),
    PartnerIssuanceMetricsModule,
  ],
  controllers: [CampaignController, BusinessCampaignController],
  providers: [CampaignService],
  exports: [CampaignService],
})
export class CampaignModule {}
