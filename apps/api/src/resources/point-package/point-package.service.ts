import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Brackets, MoreThan } from "typeorm";
import { PointPackage } from "./entities/point-package.entity";
import { CreatePointPackageDto } from "./dto/create-point-package.dto";
import { UpdatePointPackageDto } from "./dto/update-point-package.dto";
import { Plan } from "../plans/entities/plan.entity";
import { PlanVariant } from "../plans/entities/plan-variant.entity";
import { resolvePlanTargets } from "../plans/utils/plan-target.util";
import { AccessPassPlan } from "../access-passes/entities/access-pass-plan.entity";
import {
  AccessPassSubscription,
  AccessPassSubscriptionStatus,
} from "../access-passes/entities/access-pass-subscription.entity";
import { resolveAccessPassTargets } from "../access-passes/utils/access-pass-target.util";
import { PaginationResult } from "../../common/interfaces/pagination-result.interface";

import {
  BusinessPointPackage,
  BusinessPointPackageStatus,
} from "./entities/business-point-package.entity";
import { PaymentService } from "../payment/payment.service";
import { PackageType } from "../payment/dto/package-purchase.dto";
import { PaymentFulfillmentService } from "../payment/payment-fulfillment.service";
import {
  PaymentCheckout,
  PaymentCheckoutPurpose,
  PaymentCheckoutStatus,
} from "../payment/entities/payment-checkout.entity";

@Injectable()
export class PointPackageService implements OnModuleInit {
  constructor(
    @InjectRepository(PointPackage)
    private readonly pointPackageRepository: Repository<PointPackage>,
    @InjectRepository(BusinessPointPackage)
    private readonly businessPointPackageRepository: Repository<BusinessPointPackage>,
    @InjectRepository(Plan)
    private readonly planRepository: Repository<Plan>,
    @InjectRepository(PlanVariant)
    private readonly planVariantRepository: Repository<PlanVariant>,
    @InjectRepository(AccessPassPlan)
    private readonly accessPassPlanRepository: Repository<AccessPassPlan>,
    @InjectRepository(AccessPassSubscription)
    private readonly accessPassSubscriptionRepository: Repository<AccessPassSubscription>,
    private readonly paymentService: PaymentService,
    private readonly fulfillmentService: PaymentFulfillmentService,
  ) {}

  onModuleInit(): void {
    this.fulfillmentService.register(
      PaymentCheckoutPurpose.POINT_PACKAGE,
      async (checkout) => {
        await this.fulfillPaidCheckout(checkout);
      },
    );
  }

  async create(
    createPointPackageDto: CreatePointPackageDto,
  ): Promise<PointPackage> {
    const {
      plan_ids,
      plan_variant_ids,
      access_pass_ids,
      ...rest
    } = createPointPackageDto;

    const { plans, variants } = await resolvePlanTargets(
      this.planRepository,
      this.planVariantRepository,
      { planIds: plan_ids, variantIds: plan_variant_ids },
    );

    const accessPasses = await resolveAccessPassTargets(
      this.accessPassPlanRepository,
      access_pass_ids,
    );

    const pointPackage = this.pointPackageRepository.create({
      ...rest,
      plans,
      planVariants: variants,
      accessPasses,
    });

    return this.pointPackageRepository.save(pointPackage);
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
  ): Promise<{ variantIds: string[]; planId: string | null }> {
    const variant = await this.planVariantRepository.findOne({
      where: { id },
    });
    if (variant) {
      return { variantIds: [variant.id], planId: variant.planId };
    }

    const variants = await this.planVariantRepository.find({
      where: { planId: id },
    });
    return {
      variantIds: variants.map((variant) => variant.id),
      planId: id,
    };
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
  ): Promise<PaginationResult<PointPackage>> {
    const [data, total] = await this.pointPackageRepository.findAndCount({
      relations: this.packageRelations,
      order: { created_at: "DESC" },
      skip: (page - 1) * limit,
      take: limit,
    });

    const totalPages = Math.ceil(total / limit);
    const next = page < totalPages ? Number(page) + 1 : null;
    const previous = page > 1 ? Number(page) - 1 : null;

    return {
      data,
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages,
      next,
      previous,
    };
  }

  async findOne(id: string): Promise<PointPackage> {
    const pointPackage = await this.pointPackageRepository.findOne({
      where: { id },
      relations: this.packageRelations,
    });

    if (!pointPackage) {
      throw new NotFoundException("Point package not found");
    }

    return pointPackage;
  }

  async update(
    id: string,
    updatePointPackageDto: UpdatePointPackageDto,
  ): Promise<PointPackage> {
    const pointPackage = await this.findOne(id);
    const {
      plan_ids,
      plan_variant_ids,
      access_pass_ids,
      ...rest
    } = updatePointPackageDto;

    if (plan_variant_ids !== undefined || plan_ids !== undefined) {
      const { plans, variants } = await resolvePlanTargets(
        this.planRepository,
        this.planVariantRepository,
        { planIds: plan_ids, variantIds: plan_variant_ids },
      );
      pointPackage.plans = plans;
      pointPackage.planVariants = variants;
    }

    if (access_pass_ids !== undefined) {
      pointPackage.accessPasses = await resolveAccessPassTargets(
        this.accessPassPlanRepository,
        access_pass_ids,
      );
    }

    Object.assign(pointPackage, rest);
    return this.pointPackageRepository.save(pointPackage);
  }

  async remove(id: string): Promise<void> {
    const result = await this.pointPackageRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException("Point package not found");
    }
  }

  private async queryAvailablePackages(
    variantIds: string[],
    planId: string | null,
    accessPassPlanIds: string[],
    page: number,
    limit: number,
  ): Promise<PaginationResult<PointPackage>> {
    const qb = this.pointPackageRepository
      .createQueryBuilder("package")
      .leftJoinAndSelect("package.plans", "plan")
      .leftJoinAndSelect("package.planVariants", "variant")
      .leftJoinAndSelect("variant.plan", "variantPlan")
      .leftJoinAndSelect("variant.tierLevel", "variantTierLevel")
      .leftJoinAndSelect("package.accessPasses", "accessPass")
      .where("package.is_active = :isActive", { isActive: true });

    if (planId || accessPassPlanIds.length > 0) {
      qb.andWhere(
        new Brackets((sub) => {
          sub
            .where(
              "NOT EXISTS (SELECT 1 FROM point_package_plan_variants ppv WHERE ppv.point_package_id = package.id)",
            )
            .andWhere(
              "NOT EXISTS (SELECT 1 FROM point_package_plans ppp WHERE ppp.point_package_id = package.id)",
            )
            .andWhere(
              "NOT EXISTS (SELECT 1 FROM point_package_access_passes ppap WHERE ppap.point_package_id = package.id)",
            );

          if (variantIds.length > 0) {
            sub.orWhere("variant.id IN (:...variantIds)", { variantIds });
          }
          if (planId) {
            sub.orWhere("variant.plan_id = :planId", { planId });
            sub.orWhere("plan.id = :planId", { planId });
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
    const next = page < totalPages ? Number(page) + 1 : null;
    const previous = page > 1 ? Number(page) - 1 : null;

    return {
      data,
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages,
      next,
      previous,
    };
  }

  async getAvailablePackages(
    planId: string,
    page: number,
    limit: number,
  ): Promise<PaginationResult<PointPackage>> {
    const resolved = await this.resolveVariantIdsForPlanOrVariant(planId);
    return this.queryAvailablePackages(
      resolved.variantIds,
      resolved.planId,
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
  ): Promise<PaginationResult<PointPackage>> {
    const accessPassPlanIds =
      await this.getActiveAccessPassPlanIds(businessId);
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
    const pointPackage = await this.findOne(packageId);
    if (!pointPackage.is_active) {
      throw new NotFoundException("Package is not active");
    }

    return this.paymentService.initiatePackagePurchase(
      { id: businessId },
      packageId,
      pointPackage.price,
      provider,
      PackageType.POINT,
      pointPackage.name,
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

    const businessPointPackage = await this.grantPackageIfMissing(
      businessId,
      verification.packageId,
      verification.transactionId,
    );

    return {
      success: true,
      package: businessPointPackage,
    };
  }

  /**
   * Webhook backstop (guide B5): grant the paid package even if the customer
   * closed the tab before the browser confirm request.
   */
  private async fulfillPaidCheckout(
    checkout: PaymentCheckout,
  ): Promise<void> {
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
  ): Promise<BusinessPointPackage> {
    const existing = await this.businessPointPackageRepository.findOne({
      where: { transaction_id: transactionId },
    });
    if (existing) return existing;

    const pointPackage = await this.findOne(packageId);
    const businessPointPackage = this.businessPointPackageRepository.create({
      business: { id: businessId },
      package: pointPackage,
      name: pointPackage.name,
      initial_points: pointPackage.points,
      remaining_points: pointPackage.points,
      transaction_id: transactionId,
    });

    return this.businessPointPackageRepository.save(businessPointPackage);
  }

  async getMyPackages(businessId: string) {
    return this.businessPointPackageRepository.find({
      where: { business: { id: businessId } },
      order: { created_at: "DESC" },
    });
  }

  async deductPoints(businessId: string, points: number, manager: any) {
    // Find active packages with remaining points, ordered by creation (FIFO)
    const packages = await manager.find(BusinessPointPackage, {
      where: {
        business: { id: businessId },
        status: "ACTIVE", // Assuming 'ACTIVE' is the status for usable packages
        // We also need to check remaining_points > 0, but TypeORM find options for > 0 might need MoreThan
        // Let's filter in code or use query builder if needed.
        // For simplicity, let's fetch all active and filter.
      },
      order: { created_at: "ASC" },
    });

    let pointsToDeduct = points;

    for (const pkg of packages) {
      if (pointsToDeduct <= 0) break;

      if (pkg.remaining_points > 0) {
        const deduction = Math.min(pkg.remaining_points, pointsToDeduct);
        pkg.remaining_points -= deduction;
        pointsToDeduct -= deduction;

        if (pkg.remaining_points === 0) {
          pkg.status = "DEPLETED"; // Update status if depleted
        }

        await manager.save(BusinessPointPackage, pkg);
      }
    }

    if (pointsToDeduct > 0) {
      throw new BadRequestException(
        `Insufficient points. You need ${pointsToDeduct} more points from packages.`,
      );
    }
  }
  async findByPlan(planId: string): Promise<PointPackage[]> {
    const { variantIds } = await this.resolveVariantIdsForPlanOrVariant(planId);

    const qb = this.pointPackageRepository
      .createQueryBuilder("package")
      .leftJoinAndSelect("package.plans", "plan")
      .leftJoinAndSelect("package.planVariants", "variant")
      .leftJoinAndSelect("variant.plan", "variantPlan")
      .leftJoinAndSelect("variant.tierLevel", "variantTierLevel")
      .leftJoinAndSelect("package.accessPasses", "accessPass")
      .where("package.is_active = :isActive", { isActive: true });

    if (variantIds.length > 0) {
      qb.andWhere("variant.id IN (:...variantIds)", { variantIds });
    } else {
      qb.andWhere("plan.id = :planId", { planId });
    }

    return qb.orderBy("package.created_at", "DESC").getMany();
  }

  async getAggregateBalance(
    businessId: string,
  ): Promise<{ total_balance: number }> {
    const packages = await this.businessPointPackageRepository.find({
      where: {
        business: { id: businessId },
        status: BusinessPointPackageStatus.ACTIVE,
      },
    });

    const total_balance = packages.reduce(
      (sum, pkg) => sum + pkg.remaining_points,
      0,
    );

    return { total_balance };
  }
}
