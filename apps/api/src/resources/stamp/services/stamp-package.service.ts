import {
  Injectable,
  NotFoundException,
  BadRequestException,
  OnModuleInit,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Brackets, EntityManager, MoreThan } from "typeorm";
import { StampPackage } from "../entities/stamp-package.entity";
import {
  BusinessStampPackage,
  BusinessStampPackageStatus,
} from "../entities/business-stamp-package.entity";
import { CreateStampPackageDto } from "../dto/create-stamp-package.dto";
import { UpdateStampPackageDto } from "../dto/update-stamp-package.dto";
import { Plan } from "../../plans/entities/plan.entity";
import { PlanVariant } from "../../plans/entities/plan-variant.entity";
import { resolvePlanTargets } from "../../plans/utils/plan-target.util";
import { AccessPassPlan } from "../../access-passes/entities/access-pass-plan.entity";
import {
  AccessPassSubscription,
  AccessPassSubscriptionStatus,
} from "../../access-passes/entities/access-pass-subscription.entity";
import { resolveAccessPassTargets } from "../../access-passes/utils/access-pass-target.util";
import { PaginationResult } from "../../../common/interfaces/pagination-result.interface";
import { PaymentService } from "../../payment/payment.service";
import { PackageType } from "../../payment/dto/package-purchase.dto";
import { PaymentFulfillmentService } from "../../payment/payment-fulfillment.service";
import {
  PaymentCheckout,
  PaymentCheckoutPurpose,
  PaymentCheckoutStatus,
} from "../../payment/entities/payment-checkout.entity";
import {
  PointHistory,
  PointHistoryType,
} from "../../participant-campaign-balance/entities/point-history.entity";

@Injectable()
export class StampPackageService implements OnModuleInit {
  constructor(
    @InjectRepository(StampPackage)
    private readonly stampPackageRepository: Repository<StampPackage>,
    @InjectRepository(BusinessStampPackage)
    private readonly businessStampPackageRepository: Repository<BusinessStampPackage>,
    @InjectRepository(Plan)
    private readonly planRepository: Repository<Plan>,
    @InjectRepository(PlanVariant)
    private readonly planVariantRepository: Repository<PlanVariant>,
    @InjectRepository(AccessPassPlan)
    private readonly accessPassPlanRepository: Repository<AccessPassPlan>,
    @InjectRepository(AccessPassSubscription)
    private readonly accessPassSubscriptionRepository: Repository<AccessPassSubscription>,
    @InjectRepository(PointHistory)
    private readonly pointHistoryRepository: Repository<PointHistory>,
    private readonly paymentService: PaymentService,
    private readonly fulfillmentService: PaymentFulfillmentService,
  ) {}

  onModuleInit(): void {
    this.fulfillmentService.register(
      PaymentCheckoutPurpose.STAMP_PACKAGE,
      async (checkout) => {
        await this.fulfillPaidCheckout(checkout);
      },
    );
  }

  async create(dto: CreateStampPackageDto): Promise<StampPackage> {
    const { plan_ids, plan_variant_ids, access_pass_ids, ...rest } = dto;
    const { plans, variants } = await resolvePlanTargets(
      this.planRepository,
      this.planVariantRepository,
      { planIds: plan_ids, variantIds: plan_variant_ids },
    );
    const accessPasses = await resolveAccessPassTargets(
      this.accessPassPlanRepository,
      access_pass_ids,
    );

    const stampPackage = this.stampPackageRepository.create({
      ...rest,
      plans,
      planVariants: variants,
      accessPasses,
    });

    return this.stampPackageRepository.save(stampPackage);
  }

  private readonly packageRelations = [
    "plans",
    "planVariants",
    "planVariants.plan",
    "planVariants.tierLevel",
    "accessPasses",
  ];

  private async resolveVariantIdsForPlanOrVariant(
    id: string,
  ): Promise<{ variantIds: string[]; planId: string }> {
    const variant = await this.planVariantRepository.findOne({
      where: { id },
    });
    if (variant) {
      return { variantIds: [variant.id], planId: variant.planId };
    }

    const variants = await this.planVariantRepository.find({
      where: { planId: id },
    });
    return { variantIds: variants.map((v) => v.id), planId: id };
  }

  private async getActiveAccessPassPlanIds(
    businessId: string,
  ): Promise<string[]> {
    const subscriptions = await this.accessPassSubscriptionRepository.find({
      where: {
        businessId,
        status: AccessPassSubscriptionStatus.ACTIVE,
        expiresAt: MoreThan(new Date()),
      },
      select: ["planId"],
    });
    return Array.from(
      new Set(subscriptions.map((subscription) => subscription.planId)),
    );
  }

  async findAll(
    page: number,
    limit: number,
  ): Promise<PaginationResult<StampPackage>> {
    const [data, total] = await this.stampPackageRepository.findAndCount({
      relations: this.packageRelations,
      order: { created_at: "DESC" },
      skip: (page - 1) * limit,
      take: limit,
    });

    const totalPages = Math.ceil(total / limit);
    return {
      data,
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages,
      next: page < totalPages ? Number(page) + 1 : null,
      previous: page > 1 ? Number(page) - 1 : null,
    };
  }

  async findOne(id: string): Promise<StampPackage> {
    const pkg = await this.stampPackageRepository.findOne({
      where: { id },
      relations: this.packageRelations,
    });
    if (!pkg) throw new NotFoundException("Stamp package not found");
    return pkg;
  }

  async update(id: string, dto: UpdateStampPackageDto): Promise<StampPackage> {
    const pkg = await this.findOne(id);
    const { plan_ids, plan_variant_ids, access_pass_ids, ...rest } = dto;

    if (plan_variant_ids !== undefined || plan_ids !== undefined) {
      const { plans, variants } = await resolvePlanTargets(
        this.planRepository,
        this.planVariantRepository,
        { planIds: plan_ids, variantIds: plan_variant_ids },
      );
      pkg.plans = plans;
      pkg.planVariants = variants;
    }

    if (access_pass_ids !== undefined) {
      pkg.accessPasses = await resolveAccessPassTargets(
        this.accessPassPlanRepository,
        access_pass_ids,
      );
    }

    Object.assign(pkg, rest);
    return this.stampPackageRepository.save(pkg);
  }

  async remove(id: string): Promise<void> {
    const result = await this.stampPackageRepository.delete(id);
    if (result.affected === 0)
      throw new NotFoundException("Stamp package not found");
  }

  private async queryAvailablePackages(
    variantIds: string[],
    resolvedPlanId: string | null,
    accessPassPlanIds: string[],
    page: number,
    limit: number,
  ): Promise<PaginationResult<StampPackage>> {
    const qb = this.stampPackageRepository
      .createQueryBuilder("package")
      .leftJoinAndSelect("package.plans", "plan")
      .leftJoinAndSelect("package.planVariants", "variant")
      .leftJoinAndSelect("variant.plan", "variantPlan")
      .leftJoinAndSelect("variant.tierLevel", "variantTierLevel")
      .leftJoinAndSelect("package.accessPasses", "accessPass")
      .where("package.is_active = :isActive", { isActive: true });

    if (resolvedPlanId || accessPassPlanIds.length > 0) {
      qb.andWhere(
        new Brackets((sub) => {
          sub
            .where(
              "NOT EXISTS (SELECT 1 FROM stamp_package_plan_variants spv WHERE spv.stamp_package_id = package.id)",
            )
            .andWhere(
              "NOT EXISTS (SELECT 1 FROM stamp_package_plans spp WHERE spp.stamp_package_id = package.id)",
            )
            .andWhere(
              "NOT EXISTS (SELECT 1 FROM stamp_package_access_passes spap WHERE spap.stamp_package_id = package.id)",
            );

          if (variantIds.length > 0) {
            sub.orWhere("variant.id IN (:...variantIds)", { variantIds });
          }
          if (resolvedPlanId) {
            sub.orWhere("variant.plan_id = :planId", {
              planId: resolvedPlanId,
            });
            sub.orWhere("plan.id = :planId", { planId: resolvedPlanId });
          }
          if (accessPassPlanIds.length > 0) {
            sub.orWhere("accessPass.id IN (:...accessPassPlanIds)", {
              accessPassPlanIds,
            });
          }
        }),
      );
    }

    const [data, total] = await qb
      .orderBy("package.created_at", "DESC")
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const totalPages = Math.ceil(total / limit);
    return {
      data,
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages,
      next: page < totalPages ? Number(page) + 1 : null,
      previous: page > 1 ? Number(page) - 1 : null,
    };
  }

  async getAvailablePackages(
    planId: string,
    page: number,
    limit: number,
  ): Promise<PaginationResult<StampPackage>> {
    const { variantIds, planId: resolvedPlanId } =
      await this.resolveVariantIdsForPlanOrVariant(planId);
    return this.queryAvailablePackages(
      variantIds,
      resolvedPlanId,
      [],
      page,
      limit,
    );
  }

  async getAvailablePackagesForBusiness(
    businessId: string,
    planTargetId: string | null,
    page: number,
    limit: number,
  ): Promise<PaginationResult<StampPackage>> {
    const accessPassPlanIds = await this.getActiveAccessPassPlanIds(businessId);
    const resolved = planTargetId
      ? await this.resolveVariantIdsForPlanOrVariant(planTargetId)
      : { variantIds: [], planId: null };

    if (!resolved.planId && accessPassPlanIds.length === 0) {
      return {
        data: [],
        total: 0,
        page: Number(page),
        limit: Number(limit),
        totalPages: 0,
        next: null,
        previous: null,
      };
    }

    return this.queryAvailablePackages(
      resolved.variantIds,
      resolved.planId,
      accessPassPlanIds,
      page,
      limit,
    );
  }

  async buyPackage(businessId: string, packageId: string, provider: string) {
    const pkg = await this.findOne(packageId);
    if (!pkg.is_active) throw new BadRequestException("Package is not active");

    return this.paymentService.initiatePackagePurchase(
      { id: businessId },
      packageId,
      pkg.price,
      provider,
      PackageType.STAMP,
      pkg.name,
    );
  }

  async confirmPurchase(
    businessId: string,
    transactionId: string,
    provider: string,
    checkoutId?: string,
    chargeId?: string,
  ) {
    const verification = await this.paymentService.verifyPackagePurchase(
      { id: businessId },
      transactionId,
      provider,
      checkoutId,
      chargeId,
    );

    const businessPackage = await this.grantPackageIfMissing(
      businessId,
      verification.packageId,
      verification.transactionId,
    );

    return {
      success: true,
      package: businessPackage,
    };
  }

  /**
   * Webhook backstop (guide B5): grant the paid package even if the customer
   * closed the tab before the browser confirm request.
   */
  private async fulfillPaidCheckout(checkout: PaymentCheckout): Promise<void> {
    if (
      checkout.status !== PaymentCheckoutStatus.PAID ||
      !checkout.businessId
    ) {
      return;
    }
    const packageId = String(
      checkout.metadata?.packageId || checkout.purposeRef || "",
    );
    if (!packageId) return;
    await this.grantPackageIfMissing(
      checkout.businessId,
      packageId,
      checkout.chargeId || checkout.id,
    );
  }

  /** Idempotent by transaction_id so webhook + confirm can never double-grant. */
  private async grantPackageIfMissing(
    businessId: string,
    packageId: string,
    transactionId: string,
  ): Promise<BusinessStampPackage> {
    const existing = await this.businessStampPackageRepository.findOne({
      where: { transaction_id: transactionId },
    });
    if (existing) return existing;

    const pkg = await this.findOne(packageId);
    const businessPackage = this.businessStampPackageRepository.create({
      business: { id: businessId },
      package: pkg,
      name: pkg.name,
      initial_stamps: pkg.stamps,
      remaining_stamps: pkg.stamps,
      transaction_id: transactionId,
      status: BusinessStampPackageStatus.ACTIVE,
    });

    return this.businessStampPackageRepository.save(businessPackage);
  }

  async getMyPackages(businessId: string) {
    return this.businessStampPackageRepository.find({
      where: { business: { id: businessId } },
      order: { created_at: "DESC" },
    });
  }

  async deductStamps(
    businessId: string,
    stamps: number,
    manager: EntityManager,
    context?: {
      participantId?: string;
      campaignId?: string;
      businessCampaignId?: string;
      rewardId?: string;
      businessRewardId?: string;
      description?: string;
    },
  ) {
    const packages = await manager.find(BusinessStampPackage, {
      where: {
        business: { id: businessId },
        status: BusinessStampPackageStatus.ACTIVE,
      },
      order: { created_at: "ASC" }, // FIFO
      lock: { mode: "pessimistic_write" },
    });

    let stampsToDeduct = stamps;

    for (const pkg of packages) {
      if (stampsToDeduct <= 0) break;

      if (pkg.remaining_stamps > 0) {
        const deduction = Math.min(pkg.remaining_stamps, stampsToDeduct);
        pkg.remaining_stamps -= deduction;
        stampsToDeduct -= deduction;

        if (pkg.remaining_stamps === 0) {
          pkg.status = BusinessStampPackageStatus.DEPLETED;
        }

        await manager.save(BusinessStampPackage, pkg);
      }
    }

    if (stampsToDeduct > 0) {
      throw new BadRequestException(
        `Insufficient stamps. You need ${stampsToDeduct} more stamps from packages.`,
      );
    }

    // Log usage
    const history = manager.create(PointHistory, {
      business: { id: businessId },
      type: PointHistoryType.BUSINESS_STAMP_SPENT,
      stamps: stamps,
      points: 0,
      description: context?.description || "Stamps spent",
      participant: context?.participantId
        ? { id: context.participantId }
        : null,
      campaign: context?.campaignId ? { id: context.campaignId } : null,
      businessCampaign: context?.businessCampaignId
        ? { id: context.businessCampaignId }
        : null,
      reward: context?.rewardId ? { id: context.rewardId } : null,
      businessReward: context?.businessRewardId
        ? { id: context.businessRewardId }
        : null,
    });

    await manager.save(PointHistory, history);
  }

  async getAggregateBalance(
    businessId: string,
  ): Promise<{ total_balance: number }> {
    const packages = await this.businessStampPackageRepository.find({
      where: {
        business: { id: businessId },
        status: BusinessStampPackageStatus.ACTIVE,
      },
    });

    const total_balance = packages.reduce(
      (sum, pkg) => sum + pkg.remaining_stamps,
      0,
    );
    return { total_balance };
  }
}
