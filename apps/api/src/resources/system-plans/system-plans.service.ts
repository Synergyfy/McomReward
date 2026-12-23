import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  PlanTierLevelEnum,
} from "../plans/entities/plan-tier-level.entity";
import { Plan } from "../plans/entities/plan.entity";
import { PlansService } from "../plans/plans.service";
import { sortPlanVariantsByTier } from "../plans/utils/plan-variant-order.util";
import { CreateSystemPlanDto } from "./dto/create-system-plan.dto";
import { UpdateSystemPlanDto } from "./dto/update-system-plan.dto";

@Injectable()
export class SystemPlansService {
  constructor(private readonly plansService: PlansService) {}

  private toExternalUnifiedPlanResponse(plan: Plan) {
    const variants = sortPlanVariantsByTier(plan.variants || []).map((v) => {
      const activePrice = v.prices?.find((p) => p.isActive) || v.prices?.[0];
      const level = v.tierLevel?.name;
      const label =
        level === PlanTierLevelEnum.PRO_PLUS
          ? "Pro+"
          : level === PlanTierLevelEnum.PRO
            ? "Pro"
            : "Standard";
      const amount =
        activePrice?.amount != null ? Number(activePrice.amount) : undefined;

      return {
        id: v.id,
        planId: plan.id,
        tier: label,
        tierName: label,
        tierLevel: v.tierLevel,
        durationDays:
          v.tierLevel?.durationDays || (v.tierLevel?.isCalendarYear ? 365 : 90),
        isCalendarYear: v.tierLevel?.isCalendarYear || false,
        price: amount,
        features: v.features || [],
        configuration: v.configuration || {},
        isActive: v.isActive && plan.isActive,
        stripePriceId: activePrice?.stripePriceId || null,
        paypalPlanId: activePrice?.paypalPlanId || null,
        prices: v.prices || [],
        createdAt: v.created_at,
        updatedAt: v.updated_at,
        created_at: v.created_at,
        updated_at: v.updated_at,
      };
    });

    const standardVariant =
      variants.find((v) => v.tier === "Standard") || variants[0];
    const proVariant = variants.find((v) => v.tier === "Pro");
    const proPlusVariant = variants.find((v) => v.tier === "Pro+");

    const tierPrices: Record<string, number> = {};
    const tierFeatures: Record<string, string[]> = {};
    for (const v of variants) {
      if (v.price != null) tierPrices[v.tier] = v.price;
      if (v.features) tierFeatures[v.tier] = v.features;
    }

    const tierDurations: Record<string, number> = {
      Standard: standardVariant?.durationDays || 90,
      Pro: proVariant?.durationDays || 180,
      "Pro+": proPlusVariant?.durationDays || 365,
    };

    const standardPrice = standardVariant?.price ?? 0;
    const proPrice = proVariant?.price ?? standardPrice;
    const proPlusPrice = proPlusVariant?.price ?? proPrice;

    return {
      id: plan.id,
      name: plan.name,
      slug: plan.slug,
      description: plan.description || null,
      variants,
      tierPrices,
      tierFeatures,
      tierDurations,
      monthlyPrice: standardPrice,
      quarterlyPrice: proPrice,
      annualPrice: proPlusPrice,
      features: standardVariant?.features || [],
      configuration: standardVariant?.configuration || {},
      isActive: plan.isActive,
      isDefault: false,
      type: "STANDARD",
      trialDuration: null,
      seasonId: null,
      stripeMonthlyPriceId: standardVariant?.stripePriceId || null,
      stripeQuarterlyPriceId: proVariant?.stripePriceId || null,
      stripeAnnualPriceId: proPlusVariant?.stripePriceId || null,
      paypalMonthlyPlanId: standardVariant?.paypalPlanId || null,
      paypalQuarterlyPlanId: proVariant?.paypalPlanId || null,
      paypalAnnualPlanId: proPlusVariant?.paypalPlanId || null,
      createdAt: plan.created_at,
      updatedAt: plan.updated_at,
      created_at: plan.created_at,
      updated_at: plan.updated_at,
    };
  }

  private slugify(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  async create(dto: CreateSystemPlanDto) {
    const slug = this.slugify(dto.name);
    if (!slug) {
      throw new BadRequestException("Plan name must produce a valid slug");
    }

    const baseConfiguration = dto.configuration || {
      quotas: {},
      featureFlags: {},
    };
    const configuration =
      dto.trialDuration !== undefined
        ? { ...baseConfiguration, trial: { trialDuration: dto.trialDuration } }
        : baseConfiguration;

    const plan = await this.plansService.create({
      name: dto.name,
      slug,
      description: dto.description,
      isActive: dto.isActive !== false,
      variants: [
        {
          tier: PlanTierLevelEnum.STANDARD,
          price: dto.monthlyPrice,
          features: dto.features,
          configuration: configuration as any,
        },
        {
          tier: PlanTierLevelEnum.PRO,
          price: dto.quarterlyPrice,
          features: dto.features,
          configuration: configuration as any,
        },
        {
          tier: PlanTierLevelEnum.PRO_PLUS,
          price: dto.annualPrice,
          features: dto.features,
          configuration: configuration as any,
        },
      ],
    });

    return this.toExternalUnifiedPlanResponse(plan);
  }

  async findAll() {
    const unifiedPlans = await this.plansService.findAll();
    return unifiedPlans.map((plan) =>
      this.toExternalUnifiedPlanResponse(plan),
    );
  }

  async findOne(id: string) {
    try {
      const plan = await this.plansService.findOne(id);
      if (plan) {
        return this.toExternalUnifiedPlanResponse(plan);
      }
    } catch {
      // Try variant ID resolution below.
    }

    try {
      const { variant } = await this.plansService.resolveActivePrice(id);
      if (variant?.plan?.id) {
        const fullPlan = await this.plansService.findOne(variant.plan.id);
        return this.toExternalUnifiedPlanResponse(fullPlan);
      }
    } catch {
      // Not a variant ID.
    }

    throw new NotFoundException("Plan not found");
  }

  async update(id: string, dto: UpdateSystemPlanDto) {
    const updated = await this.plansService.update(id, {
      name: dto.name,
      description: dto.description,
      isActive: dto.isActive,
    });
    return this.toExternalUnifiedPlanResponse(updated);
  }

  async remove(id: string) {
    await this.plansService.findOne(id);
    return this.plansService.remove(id);
  }

  async getPlanSchema() {
    return {
      quotas: [
        {
          key: "maxActiveCampaigns",
          label: "Number of Campaigns",
          type: "number",
          unlimited: true,
        },
        {
          key: "maxRewardsPerCampaign",
          label: "Max Rewards Per Campaign",
          type: "number",
        },
        {
          key: "monthlyPointsAllowance",
          label: "Monthly Points Allowance",
          type: "number",
        },
        {
          key: "monthlyStampsAllowance",
          label: "Monthly Stamps Allowance",
          type: "number",
        },
        { key: "maxTeamMembers", label: "Max Team Members", type: "number" },
      ],
      featureFlags: [
        {
          key: "canCreateCampaignFromScratch",
          label: "Create Campaign From Scratch",
          type: "boolean",
        },
        {
          key: "canCreateRewardFromScratch",
          label: "Create Reward From Scratch",
          type: "boolean",
        },
        {
          key: "canEditAdminTemplates",
          label: "Edit Admin Templates",
          type: "boolean",
        },
        {
          key: "hasAccessToAdvancedAnalytics",
          label: "Advanced Analytics",
          type: "boolean",
        },
        { key: "canUpdateReward", label: "Update Reward", type: "boolean" },
      ],
    };
  }
}
