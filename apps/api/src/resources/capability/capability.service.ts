import {
  Injectable,
  ForbiddenException,
  Inject,
  forwardRef,
  Logger,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import moment from "moment";
import { PlanSubscriptionService } from "../plans/services/plan-subscription.service";
import { CampaignService } from "../campaign/campaign.service";
import {
  PointHistory,
  PointHistoryType,
} from "../participant-campaign-balance/entities/point-history.entity";
import { Staff } from "../staff/entities/staff.entity";
import {
  BusinessPointPackage,
  BusinessPointPackageStatus,
} from "../point-package/entities/business-point-package.entity";
import {
  BusinessStampPackage,
  BusinessStampPackageStatus,
} from "../stamp/entities/business-stamp-package.entity";
import { BusinessService } from "../business/services/business.service";
import { AccessPassService } from "../access-passes/access-pass.service";
import {
  EffectiveCapabilityConfiguration,
  resolveEffectiveEntitlementConfiguration,
} from "../plans/utils/effective-entitlement.util";

export enum ActionType {
  CREATE_CAMPAIGN = "CREATE_CAMPAIGN",
  CREATE_REWARD = "CREATE_REWARD",
  ACCESS_ANALYTICS = "ACCESS_ANALYTICS",
  EDIT_TEMPLATE = "EDIT_TEMPLATE",
  UPDATE_CAMPAIGN = "UPDATE_CAMPAIGN",
  UPDATE_REWARD = "UPDATE_REWARD",
  AWARD_POINTS = "AWARD_POINTS",
  AWARD_STAMPS = "AWARD_STAMPS",
  CREATE_STAFF = "CREATE_STAFF",
}

@Injectable()
export class CapabilityService {
  private readonly logger = new Logger(CapabilityService.name);

  constructor(
    private readonly planSubscriptionService: PlanSubscriptionService,
    @Inject(forwardRef(() => CampaignService))
    private readonly campaignService: CampaignService,
    @InjectRepository(PointHistory)
    private readonly pointHistoryRepository: Repository<PointHistory>,
    @InjectRepository(Staff)
    private readonly staffRepository: Repository<Staff>,
    @InjectRepository(BusinessPointPackage)
    private readonly businessPointPackageRepository: Repository<BusinessPointPackage>,
    @InjectRepository(BusinessStampPackage)
    private readonly businessStampPackageRepository: Repository<BusinessStampPackage>,
    @Inject(forwardRef(() => BusinessService))
    private readonly businessService: BusinessService,
    private readonly accessPassService: AccessPassService,
  ) {}

  /**
   * Resolve the effective entitlement for a business (active plan variant(s)
   * layered over any active access pass). Used by other services that need the
   * same admin-configured quotas/features without duplicating precedence rules.
   */
  async resolveEffectiveEntitlement(businessId: string) {
    const [subscriptions, accessPass] = await Promise.all([
      this.planSubscriptionService.findActiveSubscriptions(businessId),
      this.accessPassService.findActiveForBusiness(businessId),
    ]);
    const resolution = resolveEffectiveEntitlementConfiguration(
      subscriptions,
      accessPass,
    );
    return {
      ...resolution,
      hasEntitlement: subscriptions.length > 0 || Boolean(accessPass),
    };
  }

  async getEffectiveConfiguration(
    businessId: string,
  ): Promise<EffectiveCapabilityConfiguration> {
    const { configuration } =
      await this.resolveEffectiveEntitlement(businessId);
    return configuration;
  }

  async checkPermission(
    userId: string,
    action: ActionType,
    context?: Record<string, unknown>,
  ): Promise<void> {
    // 0. Check for Super Business
    const business = await this.businessService.findById(userId);
    if (business && business.isSuperBusiness) {
      return; // Super Business has no limitations
    }

    // 1. Resolve the business's active entitlement (plan variant + access pass)
    const [subscriptions, accessPass] = await Promise.all([
      this.planSubscriptionService.findActiveSubscriptions(userId),
      this.accessPassService.findActiveForBusiness(userId),
    ]);

    if (subscriptions.length === 0 && !accessPass) {
      this.logger.warn(`User ${userId} has no active plan subscription.`);
      throw new ForbiddenException("Active plan subscription required.");
    }

    const resolution = resolveEffectiveEntitlementConfiguration(
      subscriptions,
      accessPass,
    );
    if (!resolution.rawConfiguration) {
      this.logger.warn(`User ${userId} has no tier configuration.`);
      throw new ForbiddenException("Tier configuration missing.");
    }
    const effectiveConfig = resolution.configuration;

    const isFromScratch = context?.isFromScratch === true;
    const rewardCount =
      typeof context?.rewardCount === "number"
        ? context.rewardCount
        : undefined;
    const campaignId =
      typeof context?.campaignId === "string" ? context.campaignId : undefined;
    const points =
      typeof context?.points === "number" ? context.points : undefined;
    const stamps =
      typeof context?.stamps === "number" ? context.stamps : undefined;

    // 2. Enforce admin-configured limits and feature flags
    switch (action) {
      case ActionType.CREATE_CAMPAIGN:
        await this.checkCampaignLimit(userId, effectiveConfig);
        if (
          !effectiveConfig.featureFlags.canCreateCampaignFromScratch &&
          isFromScratch
        ) {
          this.logger.warn(
            `User ${userId} tried to create campaign from scratch but is not allowed.`,
          );
          throw new ForbiddenException(
            "Your tier does not allow creating campaigns from scratch.",
          );
        }
        if (rewardCount !== undefined) {
          this.checkRewardCountLimit(rewardCount, effectiveConfig);
        }
        break;

      case ActionType.UPDATE_CAMPAIGN:
        if (rewardCount !== undefined) {
          this.checkRewardCountLimit(rewardCount, effectiveConfig);
        }
        break;

      case ActionType.CREATE_REWARD:
        if (
          context?.isFromScratch !== false &&
          !effectiveConfig.featureFlags.canCreateRewardFromScratch
        ) {
          this.logger.warn(
            `User ${userId} tried to create reward from scratch but is not allowed.`,
          );
          throw new ForbiddenException(
            "Your tier does not allow creating rewards from scratch.",
          );
        }
        if (campaignId) {
          await this.checkRewardLimit(campaignId, effectiveConfig);
        }
        break;

      case ActionType.ACCESS_ANALYTICS:
        if (!effectiveConfig.featureFlags.hasAccessToAdvancedAnalytics) {
          this.logger.warn(
            `User ${userId} tried to access advanced analytics but is not allowed.`,
          );
          throw new ForbiddenException("Upgrade to access advanced analytics.");
        }
        break;

      case ActionType.EDIT_TEMPLATE:
        if (!effectiveConfig.featureFlags.canEditAdminTemplates) {
          this.logger.warn(
            `User ${userId} tried to edit admin template but is not allowed.`,
          );
          throw new ForbiddenException(
            "Your tier does not allow editing admin templates.",
          );
        }
        break;

      case ActionType.UPDATE_REWARD:
        if (!effectiveConfig.featureFlags.canUpdateReward) {
          this.logger.warn(
            `User ${userId} tried to update reward but is not allowed.`,
          );
          throw new ForbiddenException(
            "Your tier does not allow updating rewards.",
          );
        }
        break;

      case ActionType.AWARD_POINTS:
        await this.checkMonthlyPointsAllowance(
          userId,
          effectiveConfig,
          points ?? 0,
          business?.extraPoints || 0,
        );
        break;

      case ActionType.AWARD_STAMPS:
        await this.checkMonthlyStampsAllowance(
          userId,
          effectiveConfig,
          stamps ?? 1,
        );
        break;

      case ActionType.CREATE_STAFF:
        await this.checkTeamMemberLimit(userId, effectiveConfig);
        break;

      default:
        break;
    }
  }

  private async checkCampaignLimit(
    userId: string,
    config: EffectiveCapabilityConfiguration,
  ) {
    const limit = config.quotas.maxActiveCampaigns;
    if (limit === -1) return; // Unlimited

    const currentUsage =
      await this.campaignService.countActiveCampaigns(userId);

    if (currentUsage >= limit) {
      this.logger.warn(
        `User ${userId} reached campaign limit: ${currentUsage}/${limit}`,
      );
      throw new ForbiddenException(
        `You have reached your limit of ${limit} active campaigns. Upgrade or level up to unlock more.`,
      );
    }
  }

  private async checkRewardLimit(
    campaignId: string,
    config: EffectiveCapabilityConfiguration,
  ) {
    if (!campaignId) return; // Should be provided for this check
    const limit = config.quotas.maxRewardsPerCampaign;
    if (limit === -1) return; // Unlimited
    const currentUsage = await this.campaignService.countRewards(campaignId);
    if (currentUsage >= limit) {
      this.logger.warn(
        `Campaign ${campaignId} reached reward limit: ${currentUsage}/${limit}`,
      );
      throw new ForbiddenException(
        `You have reached the limit of ${limit} rewards per campaign.`,
      );
    }
  }

  private checkRewardCountLimit(
    count: number,
    config: EffectiveCapabilityConfiguration,
  ) {
    const limit = config.quotas.maxRewardsPerCampaign;
    if (limit === -1) return; // Unlimited
    if (count > limit) {
      this.logger.warn(`Reward count ${count} exceeds limit ${limit}`);
      throw new ForbiddenException(
        `You have reached the limit of ${limit} rewards per campaign.`,
      );
    }
  }

  private async getActivePointPackageBalance(
    businessId: string,
  ): Promise<number> {
    if (!this.businessPointPackageRepository?.find) return 0;
    const packages = await this.businessPointPackageRepository.find({
      where: {
        business: { id: businessId },
        status: BusinessPointPackageStatus.ACTIVE,
      },
    });
    return packages.reduce(
      (total, pkg) => total + Number(pkg.remaining_points || 0),
      0,
    );
  }

  private async getActiveStampPackageBalance(
    businessId: string,
  ): Promise<number> {
    if (!this.businessStampPackageRepository?.find) return 0;
    const packages = await this.businessStampPackageRepository.find({
      where: {
        business: { id: businessId },
        status: BusinessStampPackageStatus.ACTIVE,
      },
    });
    return packages.reduce(
      (total, pkg) => total + Number(pkg.remaining_stamps || 0),
      0,
    );
  }

  private async checkMonthlyPointsAllowance(
    userId: string,
    config: EffectiveCapabilityConfiguration,
    pointsToAward: number,
    bonusAllowance = 0,
  ) {
    const allowance = config.quotas.monthlyPointsAllowance;
    if (allowance === -1) return; // Unlimited

    const effectiveAllowance = allowance + (bonusAllowance || 0);
    const startOfMonth = moment().startOf("month").toDate();
    const endOfMonth = moment().endOf("month").toDate();

    const [result, packageBalance] = await Promise.all([
      this.pointHistoryRepository
        .createQueryBuilder("ph")
        .select("SUM(ph.points)", "total")
        .where("ph.business_id = :businessId", { businessId: userId })
        .andWhere("ph.type = :type", { type: PointHistoryType.EARN })
        .andWhere("ph.created_at BETWEEN :start AND :end", {
          start: startOfMonth,
          end: endOfMonth,
        })
        .getRawOne(),
      this.getActivePointPackageBalance(userId),
    ]);

    const totalAwarded =
      result && result.total ? parseInt(result.total, 10) : 0;
    const planRemaining = Math.max(0, effectiveAllowance - totalAwarded);
    const availableBalance = planRemaining + packageBalance;

    // Plan allowance is always consumed first; purchased add-on point
    // packages cover anything beyond the remaining monthly allowance.
    if (pointsToAward > availableBalance) {
      this.logger.warn(
        `User ${userId} needs ${pointsToAward} points but only ${availableBalance} are available (${planRemaining} plan / ${packageBalance} add-on).`,
      );
      throw new ForbiddenException(
        `You have reached your monthly points allowance of ${effectiveAllowance}. Upgrade your plan or buy a point package to award more points.`,
      );
    }
  }

  private async checkMonthlyStampsAllowance(
    userId: string,
    config: EffectiveCapabilityConfiguration,
    stampsToAward: number,
  ) {
    const allowance = config.quotas.monthlyStampsAllowance;
    if (allowance === -1) return; // Unlimited

    const startOfMonth = moment().startOf("month").toDate();
    const endOfMonth = moment().endOf("month").toDate();

    const stampQuery = (type: PointHistoryType) =>
      this.pointHistoryRepository
        .createQueryBuilder("ph")
        .select("SUM(ph.stamps)", "total")
        .where("ph.business_id = :businessId", { businessId: userId })
        .andWhere("ph.type = :type", { type })
        .andWhere("ph.created_at BETWEEN :start AND :end", {
          start: startOfMonth,
          end: endOfMonth,
        })
        .getRawOne();

    const [awardedResult, spentResult, packageBalance] = await Promise.all([
      stampQuery(PointHistoryType.STAMP_EARN),
      stampQuery(PointHistoryType.BUSINESS_STAMP_SPENT),
      this.getActiveStampPackageBalance(userId),
    ]);

    const totalAwarded =
      awardedResult && awardedResult.total
        ? parseInt(awardedResult.total, 10)
        : 0;
    const packageSpent =
      spentResult && spentResult.total ? parseInt(spentResult.total, 10) : 0;
    const allowanceUsed = Math.max(0, totalAwarded - packageSpent);
    const planRemaining = Math.max(0, allowance - allowanceUsed);
    const availableBalance = planRemaining + packageBalance;

    if (stampsToAward > availableBalance) {
      this.logger.warn(
        `User ${userId} needs ${stampsToAward} stamps but only ${availableBalance} are available (${planRemaining} plan / ${packageBalance} add-on).`,
      );
      throw new ForbiddenException(
        `You have reached your monthly stamps allowance of ${allowance}. Upgrade your plan or buy a stamp package to award more stamps.`,
      );
    }
  }

  private async checkTeamMemberLimit(
    businessId: string,
    config: EffectiveCapabilityConfiguration,
  ) {
    const limit = config.quotas.maxTeamMembers;
    if (limit === -1) return; // Unlimited

    const currentCount = await this.staffRepository.count({
      where: { business: { id: businessId } },
    });

    if (currentCount >= limit) {
      this.logger.warn(
        `Business ${businessId} reached team member limit: ${currentCount}/${limit}`,
      );
      throw new ForbiddenException(
        `You have reached your limit of ${limit} team members. Upgrade to add more staff.`,
      );
    }
  }
}
