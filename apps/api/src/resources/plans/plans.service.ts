import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  Logger,
  OnModuleInit,
  Optional,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { Plan } from "./entities/plan.entity";
import {
  PlanTierLevel,
  PlanTierLevelEnum,
} from "./entities/plan-tier-level.entity";
import { PlanVariant } from "./entities/plan-variant.entity";
import { PlanPrice } from "./entities/plan-price.entity";
import { PlanSubscription } from "./entities/plan-subscription.entity";
import { CreatePlanDto } from "./dto/create-plan.dto";
import { UpdatePlanDto } from "./dto/update-plan.dto";
import { AddPlanPriceDto } from "./dto/add-plan-price.dto";
import { PLAN_ORDER_MODES, PlanOrderMode } from "./dto/plan-order.dto";
import { sortPlanVariantsByTier } from "./utils/plan-variant-order.util";
import {
  PLAN_ORDER_SETTING_KEY,
  sortPlansByMode,
} from "./utils/plan-order.util";
import { SystemSettingService } from "../system-setting/services/system-setting.service";

@Injectable()
export class PlansService implements OnModuleInit {
  private readonly logger = new Logger(PlansService.name);

  constructor(
    @InjectRepository(Plan)
    private readonly planRepository: Repository<Plan>,
    @InjectRepository(PlanTierLevel)
    private readonly tierLevelRepository: Repository<PlanTierLevel>,
    @InjectRepository(PlanVariant)
    private readonly variantRepository: Repository<PlanVariant>,
    @InjectRepository(PlanPrice)
    private readonly priceRepository: Repository<PlanPrice>,
    @InjectRepository(PlanSubscription)
    private readonly planSubscriptionRepository: Repository<PlanSubscription>,
    private readonly dataSource: DataSource,
    @Optional()
    private readonly systemSettingService?: SystemSettingService,
  ) {}

  async onModuleInit() {
    try {
      await this.seedTierLevels();
      await this.seedDefaultPlans();
    } catch (err) {
      this.logger.warn(
        `Deferred plan seeding (database may be pending migrations): ${err?.message}`,
      );
    }
  }

  private async seedTierLevels() {
    const existingCount = await this.tierLevelRepository.count();
    if (existingCount > 0) return;

    this.logger.log(
      "Seeding default PlanTierLevels (STANDARD, PRO, PRO_PLUS)...",
    );
    const levels = [
      {
        name: PlanTierLevelEnum.STANDARD,
        sortOrder: 1,
        durationDays: 90,
        isCalendarYear: false,
      },
      {
        name: PlanTierLevelEnum.PRO,
        sortOrder: 2,
        durationDays: 180,
        isCalendarYear: false,
      },
      {
        name: PlanTierLevelEnum.PRO_PLUS,
        sortOrder: 3,
        durationDays: null,
        isCalendarYear: true,
      },
    ];

    for (const lvl of levels) {
      const entity = this.tierLevelRepository.create(lvl);
      await this.tierLevelRepository.save(entity);
    }
  }

  private async seedDefaultPlans() {
    const planCount = await this.planRepository.count();
    if (planCount > 0) return;

    this.logger.log("Seeding default MCOM Rewards Plans...");

    const defaultPlans: CreatePlanDto[] = [
      {
        name: "Starter Plan",
        slug: "starter-plan",
        description:
          "Ideal for small businesses initiating their digital loyalty and stamp programs.",
        isActive: true,
        variants: [
          {
            tier: PlanTierLevelEnum.STANDARD,
            price: 29.99,
            features: [
              "Up to 3 Active Campaigns",
              "Standard Digital Stamp Cards",
              "Basic Customer Analytics",
              "Email Support",
            ],
            configuration: {
              quotas: {
                maxActiveCampaigns: 3,
                maxRewardsPerCampaign: 2,
                monthlyPointsAllowance: 1000,
                monthlyStampsAllowance: 500,
                maxTeamMembers: 2,
              },
              featureFlags: {
                canCreateCampaignFromScratch: true,
                canCreateRewardFromScratch: true,
                canEditAdminTemplates: false,
                hasAccessToAdvancedAnalytics: false,
                canUpdateReward: true,
                priorityInSearch: false,
                allowCustomBranding: false,
              },
            },
          },
          {
            tier: PlanTierLevelEnum.PRO,
            price: 49.99,
            features: [
              "Up to 5 Active Campaigns",
              "Custom Stamp Cards & Coupons",
              "Enhanced Analytics Dashboard",
              "Priority Support",
            ],
            configuration: {
              quotas: {
                maxActiveCampaigns: 5,
                maxRewardsPerCampaign: 4,
                monthlyPointsAllowance: 3000,
                monthlyStampsAllowance: 1500,
                maxTeamMembers: 4,
              },
              featureFlags: {
                canCreateCampaignFromScratch: true,
                canCreateRewardFromScratch: true,
                canEditAdminTemplates: true,
                hasAccessToAdvancedAnalytics: true,
                canUpdateReward: true,
                priorityInSearch: true,
                allowCustomBranding: true,
              },
            },
          },
          {
            tier: PlanTierLevelEnum.PRO_PLUS,
            price: 89.99,
            features: [
              "Unlimited Campaigns & Rewards",
              "Full CRM Integration",
              "1 Year VIP Coverage & Account Manager",
              "Custom Storefront Branding",
            ],
            configuration: {
              quotas: {
                maxActiveCampaigns: -1,
                maxRewardsPerCampaign: -1,
                monthlyPointsAllowance: 10000,
                monthlyStampsAllowance: 5000,
                maxTeamMembers: 10,
              },
              featureFlags: {
                canCreateCampaignFromScratch: true,
                canCreateRewardFromScratch: true,
                canEditAdminTemplates: true,
                hasAccessToAdvancedAnalytics: true,
                canUpdateReward: true,
                priorityInSearch: true,
                allowCustomBranding: true,
              },
            },
          },
        ],
      },
      {
        name: "Growth Plan",
        slug: "growth-plan",
        description:
          "For expanding retailers and service chains wanting multi-channel customer rewards.",
        isActive: true,
        variants: [
          {
            tier: PlanTierLevelEnum.STANDARD,
            price: 59.99,
            features: [
              "Up to 10 Active Campaigns",
              "Advanced Points & Stamp Multipliers",
              "Realtime Campaign Analytics",
              "Dedicated Account Manager",
            ],
            configuration: {
              quotas: {
                maxActiveCampaigns: 10,
                maxRewardsPerCampaign: 8,
                monthlyPointsAllowance: 15000,
                monthlyStampsAllowance: 7500,
                maxTeamMembers: 8,
              },
              featureFlags: {
                canCreateCampaignFromScratch: true,
                canCreateRewardFromScratch: true,
                canEditAdminTemplates: true,
                hasAccessToAdvancedAnalytics: true,
                canUpdateReward: true,
                priorityInSearch: true,
                allowCustomBranding: true,
              },
            },
          },
          {
            tier: PlanTierLevelEnum.PRO,
            price: 99.99,
            features: [
              "Up to 25 Active Campaigns",
              "Omni-channel Customer CRM",
              "Automated Circular Rewards",
              "24/7 Priority Support",
            ],
            configuration: {
              quotas: {
                maxActiveCampaigns: 25,
                maxRewardsPerCampaign: 15,
                monthlyPointsAllowance: 35000,
                monthlyStampsAllowance: 18000,
                maxTeamMembers: 15,
              },
              featureFlags: {
                canCreateCampaignFromScratch: true,
                canCreateRewardFromScratch: true,
                canEditAdminTemplates: true,
                hasAccessToAdvancedAnalytics: true,
                canUpdateReward: true,
                priorityInSearch: true,
                allowCustomBranding: true,
              },
            },
          },
          {
            tier: PlanTierLevelEnum.PRO_PLUS,
            price: 179.99,
            features: [
              "Unlimited Everything for 1 Year",
              "Dedicated Customer Success Specialist",
              "White-label Card Customization",
              "Priority Placement in Ecosystem",
            ],
            configuration: {
              quotas: {
                maxActiveCampaigns: -1,
                maxRewardsPerCampaign: -1,
                monthlyPointsAllowance: 100000,
                monthlyStampsAllowance: 50000,
                maxTeamMembers: 50,
              },
              featureFlags: {
                canCreateCampaignFromScratch: true,
                canCreateRewardFromScratch: true,
                canEditAdminTemplates: true,
                hasAccessToAdvancedAnalytics: true,
                canUpdateReward: true,
                priorityInSearch: true,
                allowCustomBranding: true,
              },
            },
          },
        ],
      },
    ];

    for (const planDto of defaultPlans) {
      try {
        await this.create(planDto);
      } catch (e) {
        this.logger.error(`Error seeding plan ${planDto.name}: ${e.message}`);
      }
    }
  }

  private assertExactlyThreeTiers(dto: CreatePlanDto) {
    if (!dto.variants || dto.variants.length !== 3) {
      throw new BadRequestException(
        "A Plan must be configured with exactly 3 variants (STANDARD, PRO, PRO_PLUS).",
      );
    }

    const tiers = new Set(dto.variants.map((v) => v.tier));
    if (
      !tiers.has(PlanTierLevelEnum.STANDARD) ||
      !tiers.has(PlanTierLevelEnum.PRO) ||
      !tiers.has(PlanTierLevelEnum.PRO_PLUS)
    ) {
      throw new BadRequestException(
        "Variants must include STANDARD (90d), PRO (180d), and PRO_PLUS (1yr).",
      );
    }
  }

  async create(dto: CreatePlanDto): Promise<Plan> {
    this.assertExactlyThreeTiers(dto);

    const existing = await this.planRepository.findOne({
      where: { slug: dto.slug },
    });
    if (existing) {
      throw new ConflictException(
        `Plan with slug "${dto.slug}" already exists`,
      );
    }

    const minSortResult = await this.planRepository
      .createQueryBuilder("plan")
      .select("MIN(plan.sortOrder)", "minSortOrder")
      .getRawOne<{ minSortOrder: string | number | null }>();
    const sortOrder =
      minSortResult?.minSortOrder == null
        ? 0
        : Number(minSortResult.minSortOrder) - 1;

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const plan = queryRunner.manager.create(Plan, {
        name: dto.name,
        slug: dto.slug,
        description: dto.description,
        isActive: dto.isActive !== false,
        sortOrder,
      });
      const savedPlan = await queryRunner.manager.save(plan);

      const tierLevels = await queryRunner.manager.find(PlanTierLevel);

      for (const vDto of dto.variants) {
        const tierLevel = tierLevels.find((t) => t.name === vDto.tier);
        if (!tierLevel) {
          throw new BadRequestException(
            `Tier level ${vDto.tier} not found in database`,
          );
        }

        const variant = queryRunner.manager.create(PlanVariant, {
          planId: savedPlan.id,
          tierLevelId: tierLevel.id,
          configuration: vDto.configuration || { quotas: {}, featureFlags: {} },
          features: vDto.features || [],
          isActive: true,
        });
        const savedVariant = await queryRunner.manager.save(variant);

        const price = queryRunner.manager.create(PlanPrice, {
          planVariantId: savedVariant.id,
          amount: Number(vDto.price),
          currency: "GBP",
          isActive: true,
          effectiveFrom: new Date(),
          effectiveTo: null,
        });
        await queryRunner.manager.save(price);
      }

      await queryRunner.commitTransaction();
      return this.findOne(savedPlan.id);
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  private withOrderedVariants(plan: Plan): Plan {
    plan.variants = sortPlanVariantsByTier(plan.variants);
    return plan;
  }

  async findAll(): Promise<Plan[]> {
    const plans = await this.planRepository.find({
      where: { isActive: true },
      relations: ["variants", "variants.tierLevel", "variants.prices"],
      order: { created_at: "ASC" },
    });
    const mode = await this.getOrderMode();
    return sortPlansByMode(
      plans.map((plan) => this.withOrderedVariants(plan)),
      mode,
    );
  }

  async findAllAdmin(): Promise<Plan[]> {
    const plans = await this.planRepository.find({
      relations: ["variants", "variants.tierLevel", "variants.prices"],
      order: { created_at: "ASC" },
    });
    const mode = await this.getOrderMode();
    return sortPlansByMode(
      plans.map((plan) => this.withOrderedVariants(plan)),
      mode,
    );
  }

  async getOrderMode(): Promise<PlanOrderMode> {
    const raw = await this.systemSettingService?.get(PLAN_ORDER_SETTING_KEY);
    return PLAN_ORDER_MODES.includes(raw as PlanOrderMode)
      ? (raw as PlanOrderMode)
      : "custom";
  }

  async setOrderMode(mode: PlanOrderMode): Promise<PlanOrderMode> {
    if (!PLAN_ORDER_MODES.includes(mode)) {
      throw new BadRequestException(
        `Invalid plan order mode. Must be one of: ${PLAN_ORDER_MODES.join(", ")}`,
      );
    }
    await this.systemSettingService?.set({
      key: PLAN_ORDER_SETTING_KEY,
      value: mode,
      description:
        "How plans are ordered wherever MCOM Rewards plans are fetched",
    });
    return mode;
  }

  /**
   * Persist a manual plan order and switch the global order mode to custom so
   * every plan fetch in MCOM Rewards uses this sequence.
   */
  async reorder(planIds: string[]): Promise<void> {
    const ids = [
      ...new Set(
        (planIds ?? []).map((id) => String(id).trim()).filter(Boolean),
      ),
    ];
    if (ids.length === 0) {
      throw new BadRequestException("At least one plan ID is required");
    }

    const allPlans = await this.planRepository.find({
      order: { sortOrder: "ASC", created_at: "ASC" },
    });
    const byId = new Map(allPlans.map((plan) => [plan.id, plan]));
    const selected: Plan[] = [];
    for (const id of ids) {
      const plan = byId.get(id);
      if (!plan) {
        throw new NotFoundException(`Plan not found: ${id}`);
      }
      selected.push(plan);
    }

    const selectedSet = new Set(ids);
    const remaining = allPlans.filter((plan) => !selectedSet.has(plan.id));
    const orderedPlans = [...selected, ...remaining];

    // Only update the rank column so reordering does not count as a content
    // update for the "Updated date" ordering mode.
    await this.dataSource.transaction(async (manager) => {
      for (let index = 0; index < orderedPlans.length; index += 1) {
        await manager.query(
          `UPDATE "plans" SET "sort_order" = $1 WHERE "id" = $2`,
          [index, orderedPlans[index].id],
        );
      }
    });
    await this.setOrderMode("custom");
  }

  async getPlanBreakdown() {
    const plans = await this.planRepository.find({
      relations: ["variants", "variants.tierLevel", "variants.prices"],
      order: { created_at: "ASC" },
    });
    const mode = await this.getOrderMode();
    const orderedPlans = sortPlansByMode(
      plans.map((plan) => this.withOrderedVariants(plan)),
      mode,
    );

    const counts = await this.planSubscriptionRepository
      .createQueryBuilder("sub")
      .leftJoin("sub.planVariant", "variant")
      .leftJoin("variant.plan", "plan")
      .select("plan.id", "planId")
      .addSelect("COUNT(sub.id)", "count")
      .where("plan.id IS NOT NULL")
      .groupBy("plan.id")
      .getRawMany<{ planId: string; count: string }>();

    const countMap = new Map<string, number>(
      counts.map((c) => [c.planId, parseInt(c.count, 10) || 0]),
    );

    const activePrice = (variant?: PlanVariant) =>
      variant?.prices?.find((p) => p.isActive) || variant?.prices?.[0];

    return orderedPlans.map((plan) => {
      const standard = plan.variants?.find(
        (v) => v.tierLevel?.name === PlanTierLevelEnum.STANDARD,
      );
      const pro = plan.variants?.find(
        (v) => v.tierLevel?.name === PlanTierLevelEnum.PRO,
      );
      const proPlus = plan.variants?.find(
        (v) => v.tierLevel?.name === PlanTierLevelEnum.PRO_PLUS,
      );

      return {
        id: plan.id,
        name: plan.name,
        businessCount: countMap.get(plan.id) ?? 0,
        monthlyPrice: String(activePrice(standard)?.amount ?? 0),
        quarterlyPrice: String(activePrice(pro)?.amount ?? 0),
        annualPrice: String(activePrice(proPlus)?.amount ?? 0),
        features: standard?.features || [],
        status: plan.isActive ? "published" : "draft",
      };
    });
  }

  async findOne(id: string): Promise<Plan> {
    const plan = await this.planRepository.findOne({
      where: { id },
      relations: ["variants", "variants.tierLevel", "variants.prices"],
    });
    if (!plan) {
      throw new NotFoundException(`Plan with ID ${id} not found`);
    }
    return this.withOrderedVariants(plan);
  }

  async findBySlug(slug: string): Promise<Plan> {
    const plan = await this.planRepository.findOne({
      where: { slug },
      relations: ["variants", "variants.tierLevel", "variants.prices"],
    });
    if (!plan) {
      throw new NotFoundException(`Plan with slug ${slug} not found`);
    }
    return this.withOrderedVariants(plan);
  }

  async resolveActivePrice(
    variantIdOrPlanId: string,
  ): Promise<{ variant: PlanVariant; price: PlanPrice }> {
    // 1. First check if ID matches a PlanVariant
    const variant = await this.variantRepository.findOne({
      where: { id: variantIdOrPlanId },
      relations: ["plan", "tierLevel", "prices"],
    });

    if (variant) {
      const activePrice =
        variant.prices?.find((p) => p.isActive) || variant.prices?.[0];
      if (!activePrice) {
        throw new NotFoundException(
          `No active price configured for variant ${variant.id}`,
        );
      }
      return { variant, price: activePrice };
    }

    // 2. If not a variant ID, check if it's a Plan ID and return its Standard variant
    const plan = await this.planRepository.findOne({
      where: { id: variantIdOrPlanId },
      relations: ["variants", "variants.tierLevel", "variants.prices"],
    });

    if (plan && plan.variants?.length > 0) {
      const defaultVariant =
        plan.variants.find(
          (v) => v.tierLevel?.name === PlanTierLevelEnum.STANDARD,
        ) || plan.variants[0];
      const activePrice =
        defaultVariant.prices?.find((p) => p.isActive) ||
        defaultVariant.prices?.[0];
      if (!activePrice) {
        throw new NotFoundException(
          `No active price configured for plan ${plan.id}`,
        );
      }
      return { variant: defaultVariant, price: activePrice };
    }

    throw new NotFoundException(
      `Plan or Variant with ID ${variantIdOrPlanId} not found`,
    );
  }

  async addVariantPrice(
    variantId: string,
    dto: AddPlanPriceDto,
  ): Promise<PlanPrice> {
    const variant = await this.variantRepository.findOne({
      where: { id: variantId },
      relations: ["prices"],
    });
    if (!variant) {
      throw new NotFoundException(`Plan Variant ${variantId} not found`);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Retire existing active prices for this variant
      await queryRunner.manager.update(
        PlanPrice,
        { planVariantId: variantId, isActive: true },
        { isActive: false, effectiveTo: new Date() },
      );

      // 2. Insert new active price row
      const newPrice = queryRunner.manager.create(PlanPrice, {
        planVariantId: variantId,
        amount: Number(dto.amount),
        currency: dto.currency || "GBP",
        stripePriceId: dto.stripePriceId || null,
        paypalPlanId: dto.paypalPlanId || null,
        isActive: true,
        effectiveFrom: new Date(),
        effectiveTo: null,
      });

      const savedPrice = await queryRunner.manager.save(newPrice);
      await queryRunner.manager.query(
        `UPDATE "plans" SET "updated_at" = NOW() WHERE "id" = $1`,
        [variant.planId],
      );
      await queryRunner.commitTransaction();
      return savedPrice;
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async update(id: string, dto: UpdatePlanDto): Promise<Plan> {
    await this.dataSource.transaction(async (manager) => {
      const plan = await manager.findOne(Plan, {
        where: { id },
        relations: ["variants", "variants.tierLevel", "variants.prices"],
      });

      if (!plan) {
        throw new NotFoundException(`Plan with ID ${id} not found`);
      }

      if (dto.slug && dto.slug !== plan.slug) {
        const existing = await manager.findOne(Plan, {
          where: { slug: dto.slug },
        });
        if (existing && existing.id !== id) {
          throw new ConflictException(
            `Plan with slug "${dto.slug}" already exists`,
          );
        }
      }

      if (dto.name) plan.name = dto.name;
      if (dto.slug) plan.slug = dto.slug;
      if (dto.description !== undefined) plan.description = dto.description;
      if (dto.isActive !== undefined) plan.isActive = dto.isActive;

      await manager.save(plan);

      if (dto.variants && dto.variants.length > 0) {
        const tierLevels = await manager.find(PlanTierLevel);

        for (const vDto of dto.variants) {
          let variant = plan.variants?.find(
            (v) => v.tierLevel?.name === vDto.tier,
          );

          if (!variant) {
            const tierLevel = tierLevels.find((t) => t.name === vDto.tier);
            if (!tierLevel) {
              throw new BadRequestException(
                `Tier level ${vDto.tier} not found in database`,
              );
            }

            variant = manager.create(PlanVariant, {
              planId: plan.id,
              tierLevelId: tierLevel.id,
              configuration: vDto.configuration || {
                quotas: {},
                featureFlags: {},
              },
              features: vDto.features || [],
              isActive: true,
            });
            variant = await manager.save(variant);
            plan.variants = plan.variants
              ? [...plan.variants, variant]
              : [variant];
          } else {
            if (vDto.features !== undefined) variant.features = vDto.features;
            if (vDto.configuration) {
              variant.configuration = {
                ...variant.configuration,
                ...vDto.configuration,
              };
            }
            variant = await manager.save(variant);
          }

          if (vDto.price !== undefined) {
            const currentActivePrice = variant.prices?.find((p) => p.isActive);
            if (
              !currentActivePrice ||
              Number(currentActivePrice.amount) !== Number(vDto.price)
            ) {
              await manager.update(
                PlanPrice,
                { planVariantId: variant.id, isActive: true },
                { isActive: false, effectiveTo: new Date() },
              );

              const newPrice = manager.create(PlanPrice, {
                planVariantId: variant.id,
                amount: Number(vDto.price),
                currency: "GBP",
                isActive: true,
                effectiveFrom: new Date(),
                effectiveTo: null,
              });
              const savedPrice = await manager.save(newPrice);
              variant.prices = variant.prices
                ? [...variant.prices, savedPrice]
                : [savedPrice];
            }
          }
        }
      }

      await manager.query(
        `UPDATE "plans" SET "updated_at" = NOW() WHERE "id" = $1`,
        [id],
      );
    });

    return this.findOne(id);
  }

  async remove(id: string): Promise<{ message: string }> {
    const plan = await this.findOne(id);
    plan.isActive = false;
    await this.planRepository.save(plan);
    return { message: "Plan soft deleted (deactivated) successfully" };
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
          unlimited: true,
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
          label: "Advanced Analytics Dashboard",
          type: "boolean",
        },
        { key: "canUpdateReward", label: "Update Reward", type: "boolean" },
        {
          key: "priorityInSearch",
          label: "Priority Placement in Search",
          type: "boolean",
        },
      ],
    };
  }
}
