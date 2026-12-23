import { Injectable, Logger, Inject, forwardRef } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, ILike } from "typeorm";
import {
  PlanSubscription,
  PlanSubscriptionSource,
  SubscriptionStatus,
  SubscriptionPlanType,
} from "../entities/plan-subscription.entity";
import { PlanVariant } from "../entities/plan-variant.entity";
import { Plan } from "../entities/plan.entity";
import { PlanPayment } from "../entities/plan-payment.entity";
import { Business } from "../../business/entities/business.entity";
import { PaymentProvider } from "../../payment-history/entities/payment-history.entity";
import {
  CentralPackage,
  McomCentralService,
} from "../../sso/mcom-central.service";
import { PlatformEntitlement } from "../../sso/interfaces/entitlement.interface";
import { ConfigService } from "@nestjs/config";
import {
  extractTierFromPlanName,
  stripTierSuffix,
} from "../utils/plan-display.util";
import {
  isCentralSubscription,
  resolveEffectiveSubscription,
  resolveEffectiveSubscriptions,
} from "../utils/subscription-priority.util";
import { sortPlanVariantsByTier } from "../utils/plan-variant-order.util";

@Injectable()
export class PlanSubscriptionService {
  private readonly logger = new Logger(PlanSubscriptionService.name);

  // In-memory cache for active subscriptions
  private readonly activeSubscriptionCache = new Map<
    string,
    { data: PlanSubscription[]; expiresAt: number }
  >();

  // Cached read of the Super Business privilege. Kept separate from the
  // subscription cache so grant/revoke can be invalidated independently.
  private readonly superBusinessCache = new Map<
    string,
    { value: boolean; expiresAt: number }
  >();

  private cachedTtlMs?: number;
  private readonly MAX_CACHE_SIZE = 5000;

  constructor(
    @InjectRepository(PlanSubscription)
    private readonly subscriptionRepository: Repository<PlanSubscription>,
    @InjectRepository(PlanPayment)
    private readonly paymentRepository: Repository<PlanPayment>,
    @InjectRepository(PlanVariant)
    private readonly planVariantRepository: Repository<PlanVariant>,
    @InjectRepository(Plan)
    private readonly planRepository: Repository<Plan>,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    @Inject(forwardRef(() => McomCentralService))
    private readonly mcomCentralService: McomCentralService,
    private readonly configService: ConfigService,
  ) {}

  private getCacheTtlMs(): number {
    if (this.cachedTtlMs !== undefined) return this.cachedTtlMs;
    const fromEnv = this.configService.get<number>("SUBSCRIPTION_CACHE_TTL_MS");
    if (typeof fromEnv === "number" && !Number.isNaN(fromEnv)) {
      this.cachedTtlMs = fromEnv;
      return fromEnv;
    }
    const parsed = parseInt(
      this.configService.get<string>(
        "SUBSCRIPTION_CACHE_TTL_MS",
      ) as unknown as string,
      10,
    );
    this.cachedTtlMs = !Number.isNaN(parsed) && parsed > 0 ? parsed : 15000;
    return this.cachedTtlMs;
  }

  private getCacheKey(businessId: string): string {
    return `subscription:active:${businessId}`;
  }

  invalidateSubscriptionCache(businessId: string): void {
    this.activeSubscriptionCache.delete(this.getCacheKey(businessId));
  }

  invalidateSuperBusinessCache(businessId: string): void {
    this.superBusinessCache.delete(`super:${businessId}`);
  }

  clearAllSubscriptionCache(): void {
    this.activeSubscriptionCache.clear();
  }

  private readonly subscriptionRelations = [
    "planVariant",
    "planVariant.plan",
    "planVariant.tierLevel",
    "planVariant.prices",
    "price",
    "payment",
  ];

  /**
   * Resolve the subscription that currently governs access. A locally
   * purchased plan always wins over a Central membership plan, which wins over
   * a trial. When nothing is active we return the newest record so callers can
   * still report an expired plan/trial.
   */
  async findOneByBusinessId(
    businessId: string,
  ): Promise<PlanSubscription | null> {
    const subscriptions = await this.subscriptionRepository.find({
      where: { business: { id: businessId } },
      relations: this.subscriptionRelations,
      order: { created_at: "DESC" },
    });
    return resolveEffectiveSubscription(subscriptions);
  }

  async findActiveSubscriptions(
    businessId: string,
  ): Promise<PlanSubscription[]> {
    const cacheKey = this.getCacheKey(businessId);
    const cached = this.activeSubscriptionCache.get(cacheKey);
    const nowMs = Date.now();
    if (cached && cached.expiresAt > nowMs) {
      return cached.data;
    }

    const subscriptions = await this.subscriptionRepository.find({
      where: {
        business: { id: businessId },
        status: SubscriptionStatus.ACTIVE,
      },
      relations: this.subscriptionRelations,
    });

    // Only the highest-priority active source grants access. Keeping the
    // other source rows untouched lets a Central membership take over as
    // soon as the local plan expires.
    const filtered = resolveEffectiveSubscriptions(subscriptions);

    if (this.activeSubscriptionCache.size >= this.MAX_CACHE_SIZE) {
      const keysToDelete = Array.from(
        this.activeSubscriptionCache.keys(),
      ).slice(0, 500);
      for (const k of keysToDelete) {
        this.activeSubscriptionCache.delete(k);
      }
    }

    this.activeSubscriptionCache.set(cacheKey, {
      data: filtered,
      expiresAt: nowMs + this.getCacheTtlMs(),
    });
    return filtered;
  }

  async findActiveSubscription(
    businessId: string,
  ): Promise<PlanSubscription | null> {
    const subs = await this.findActiveSubscriptions(businessId);
    return subs.length > 0 ? subs[0] : null;
  }

  async hasActiveSubscription(businessId: string): Promise<boolean> {
    const active = await this.findActiveSubscriptions(businessId);
    return active.length > 0;
  }

  /**
   * Live (cached) read of the Super Business privilege.
   *
   * Guards must not trust the JWT claim for this: an admin can revoke the
   * privilege at any time, and the token may still say `true` until refresh.
   */
  async isSuperBusiness(businessId: string): Promise<boolean> {
    const cacheKey = `super:${businessId}`;
    const nowMs = Date.now();
    const cached = this.superBusinessCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached.value;
    }

    const business = await this.businessRepository.findOne({
      where: { id: businessId },
      select: ["id", "isSuperBusiness"],
    });
    const value = business?.isSuperBusiness === true;

    if (this.superBusinessCache.size >= this.MAX_CACHE_SIZE) {
      const keysToDelete = Array.from(this.superBusinessCache.keys()).slice(
        0,
        500,
      );
      for (const key of keysToDelete) {
        this.superBusinessCache.delete(key);
      }
    }

    this.superBusinessCache.set(cacheKey, {
      value,
      expiresAt: nowMs + this.getCacheTtlMs(),
    });
    return value;
  }

  async getMySubscription(user: any): Promise<PlanSubscription | null> {
    return this.findOneByBusinessId(user.id);
  }

  async syncFromAppPlan(
    businessId: string,
    appPlan: {
      source?: "membership" | "direct" | string;
      platform?: string;
      clientId?: string;
      planId?: string;
      planName?: string;
      status?: string;
      quotas?: Record<string, any>;
      limits?: Record<string, any>;
      membershipPlanName?: string;
      expiresAt?: string;
      directPlan?: any;
      membershipPlan?: any;
    },
  ): Promise<PlanSubscription | null> {
    if (!appPlan) return null;

    const source = this.resolveAppPlanSource(appPlan);
    const isTrial = source === PlanSubscriptionSource.TRIAL;
    const fallbackDays = isTrial ? 14 : 365;
    const expiresAt = appPlan.expiresAt
      ? new Date(appPlan.expiresAt)
      : new Date(Date.now() + fallbackDays * 24 * 60 * 60 * 1000);
    const isExpired = expiresAt <= new Date();
    const isActive = appPlan.status === "active" && !isExpired;

    // Resolve unified plan variant
    let variant: PlanVariant | null = null;
    if (appPlan.planName) {
      const plan = await this.planRepository.findOne({
        where: { name: appPlan.planName },
        relations: ["variants", "variants.tierLevel", "variants.prices"],
      });
      if (plan && plan.variants?.length > 0) {
        variant = sortPlanVariantsByTier(plan.variants)[0];
      }
    }

    if (!variant) {
      const allPlans = await this.planRepository.find({
        where: { isActive: true },
        relations: ["variants", "variants.tierLevel", "variants.prices"],
      });
      if (allPlans.length > 0 && allPlans[0].variants?.length > 0) {
        variant = sortPlanVariantsByTier(allPlans[0].variants)[0];
      }
    }

    // Only update the row for this source. A Central membership sync must
    // never replace a plan the business purchased directly from us.
    let subscription = await this.subscriptionRepository.findOne({
      where: { business: { id: businessId }, source },
      relations: ["planVariant", "price"],
    });

    const transactionId = `CENTRAL-APPPLAN-${appPlan.source || "bundle"}-${appPlan.planId || "active"}`;

    if (subscription) {
      if (variant) {
        subscription.planVariant = variant;
        subscription.planVariantId = variant.id;
        const activePrice =
          variant.prices?.find((p) => p.isActive) || variant.prices?.[0];
        if (activePrice) {
          subscription.price = activePrice;
          subscription.priceId = activePrice.id;
        }
      }
      subscription.status = isActive
        ? SubscriptionStatus.ACTIVE
        : SubscriptionStatus.EXPIRED;
      subscription.isActive = isActive;
      subscription.expires_at = expiresAt;
      subscription.transaction_id = transactionId;
      subscription.source = source;
      subscription.is_trial = isTrial;
      // Central owns this access; it must never be picked up by the local
      // renewal scheduler.
      subscription.autoRenew = false;
      subscription.nextBillingAt = null;
    } else {
      const activePrice =
        variant?.prices?.find((p) => p.isActive) || variant?.prices?.[0];
      subscription = this.subscriptionRepository.create({
        business: { id: businessId } as Business,
        planVariant: variant || undefined,
        planVariantId: variant?.id,
        price: activePrice || undefined,
        priceId: activePrice?.id,
        plan_type: this.mapPlanType(appPlan.planName || "monthly"),
        starts_at: new Date(),
        expires_at: expiresAt,
        status: isActive
          ? SubscriptionStatus.ACTIVE
          : SubscriptionStatus.EXPIRED,
        isActive,
        is_trial: isTrial,
        source,
        transaction_id: transactionId,
        payment_provider: PaymentProvider.STRIPE,
      });
    }

    this.logger.log(
      `Synced appPlan "${appPlan.planName}" (source: ${appPlan.source}, active: ${isActive}) for business ${businessId}`,
    );

    const saved = await this.subscriptionRepository.save(subscription);
    this.invalidateSubscriptionCache(businessId);
    return saved;
  }

  /**
   * Resolve the local plan variant Central is referring to.
   *
   * `plan.planId` can be one of our plan-variant ids, plan ids/slugs; the tier
   * may also be encoded in the plan name (e.g. "Gold Pro"). We always return
   * one of OUR variants so the dashboard can show the local plan + tier.
   */
  async resolveEntitlementVariant(
    planId?: string | null,
    planName?: string | null,
  ): Promise<PlanVariant | null> {
    const desiredTier = extractTierFromPlanName(planName);
    const isUUID = (value: string) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value,
      );

    // 1. Central may send the id of one of our plan variants.
    if (planId && isUUID(planId)) {
      const variant = await this.planVariantRepository.findOne({
        where: { id: planId },
        relations: ["plan", "tierLevel", "prices"],
      });
      if (variant) return variant;
    }

    // 2. Plan id or slug.
    if (planId) {
      const plan = await this.planRepository.findOne({
        where: isUUID(planId)
          ? [{ slug: planId }, { id: planId }]
          : { slug: planId },
        relations: ["variants", "variants.tierLevel", "variants.prices"],
      });
      if (plan) return this.pickVariant(plan, desiredTier);
    }

    // 3. Plan name, with any tier suffix removed ("Gold Pro" → "Gold").
    const baseName = stripTierSuffix(planName);
    if (baseName) {
      const plan = await this.planRepository.findOne({
        where: { name: ILike(baseName) },
        relations: ["variants", "variants.tierLevel", "variants.prices"],
      });
      if (plan) return this.pickVariant(plan, desiredTier);
    }

    return null;
  }

  private pickVariant(
    plan: Plan,
    desiredTier?: string | null,
  ): PlanVariant | null {
    const variants = plan.variants || [];
    if (variants.length === 0) return null;

    if (desiredTier) {
      const match = variants.find(
        (variant) =>
          (variant.tierLevel?.name || "").toUpperCase() === desiredTier,
      );
      if (match) return match;
    }

    return sortPlanVariantsByTier(variants)[0];
  }

  /**
   * Expire only the records we provisioned from Central. Locally purchased
   * plans/passes are left alone.
   */
  private async expireCentralSubscriptions(businessId: string): Promise<void> {
    const subscriptions = await this.subscriptionRepository.find({
      where: { business: { id: businessId } },
    });
    const centralSubscriptions = subscriptions.filter((subscription) =>
      isCentralSubscription(subscription),
    );

    const active = centralSubscriptions.filter(
      (subscription) =>
        subscription.status === SubscriptionStatus.ACTIVE ||
        subscription.isActive === true,
    );
    if (active.length === 0) return;

    for (const subscription of active) {
      subscription.status = SubscriptionStatus.EXPIRED;
      subscription.isActive = false;
    }
    await this.subscriptionRepository.save(active);
    this.invalidateSubscriptionCache(businessId);
  }

  async syncFromEntitlement(
    businessId: string,
    entitlement: PlatformEntitlement,
  ): Promise<PlanSubscription | null> {
    if (!entitlement) return null;

    const access = entitlement.access;
    const accessType = access?.accessType;
    const planData = entitlement.plan;
    const hasAccess = access?.hasAccess === true;

    // Direct access passes are provisioned by AccessPassService. Never let a
    // pass create a plan subscription, otherwise the plan tier would shadow
    // the pass's own quotas and feature flags.
    const isDirectPass = accessType === "DIRECT_PACKAGE";

    if (!hasAccess || isDirectPass) {
      await this.expireCentralSubscriptions(businessId);
      return null;
    }

    const isTrial = accessType === "TRIAL_PROGRAMME";
    const source = isTrial
      ? PlanSubscriptionSource.TRIAL
      : PlanSubscriptionSource.MEMBERSHIP;

    // Resolve expiry date
    let expiresAt: Date;
    if (isTrial && entitlement.trialContext?.trialExpiresAt) {
      expiresAt = new Date(entitlement.trialContext.trialExpiresAt);
    } else if (isTrial) {
      expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    } else if (planData?.expiresAt) {
      expiresAt = new Date(planData.expiresAt);
    } else {
      // Membership bundles have no per-plan expiry; access follows the
      // membership and is revalidated with Central.
      expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    }

    const isExpired = expiresAt <= new Date();
    const isActive = !isExpired;

    // Resolve the local plan variant from the Central plan id/name. Central is
    // only used to identify the plan; the dashboard always renders OUR name.
    let variant: PlanVariant | null = await this.resolveEntitlementVariant(
      planData?.planId,
      planData?.planName,
    );

    if (!variant) {
      const allPlans = await this.planRepository.find({
        where: { isActive: true },
        relations: ["variants", "variants.tierLevel", "variants.prices"],
      });
      if (allPlans.length > 0 && allPlans[0].variants?.length > 0) {
        variant = sortPlanVariantsByTier(allPlans[0].variants)[0];
      }
    }

    // A Central membership/trial only ever owns its own row. Locally
    // purchased plans are never overwritten, so they keep priority until they
    // expire.
    let subscription = await this.subscriptionRepository.findOne({
      where: { business: { id: businessId }, source },
      relations: ["planVariant", "price"],
    });

    const sourceTag =
      planData?.source ||
      (isTrial
        ? "trial"
        : accessType === "PAID_MEMBERSHIP"
          ? "membership"
          : "direct");

    const transactionId = `CENTRAL-ENTITLEMENT-${accessType}-${planData?.planId || "active"}`;

    if (subscription) {
      if (variant) {
        subscription.planVariant = variant;
        subscription.planVariantId = variant.id;
        const activePrice =
          variant.prices?.find((p) => p.isActive) || variant.prices?.[0];
        if (activePrice) {
          subscription.price = activePrice;
          subscription.priceId = activePrice.id;
        }
      }
      subscription.status = isActive
        ? SubscriptionStatus.ACTIVE
        : SubscriptionStatus.EXPIRED;
      subscription.isActive = isActive;
      subscription.expires_at = expiresAt;
      subscription.transaction_id = transactionId;
      subscription.source = source;
      subscription.is_trial = isTrial;
      subscription.autoRenew = false;
      subscription.nextBillingAt = null;
      if (isTrial && entitlement.trialContext?.daysRemaining !== undefined) {
        subscription.trial_days = entitlement.trialContext.daysRemaining;
      }
    } else {
      const activePrice =
        variant?.prices?.find((p) => p.isActive) || variant?.prices?.[0];
      subscription = this.subscriptionRepository.create({
        business: { id: businessId } as Business,
        planVariant: variant || undefined,
        planVariantId: variant?.id,
        price: activePrice || undefined,
        priceId: activePrice?.id,
        plan_type: this.mapPlanType(planData?.planName || "monthly"),
        starts_at: new Date(),
        expires_at: expiresAt,
        status: isActive
          ? SubscriptionStatus.ACTIVE
          : SubscriptionStatus.EXPIRED,
        isActive,
        is_trial: isTrial,
        source,
        trial_days: isTrial
          ? (entitlement.trialContext?.daysRemaining || 14)
          : undefined,
        transaction_id: transactionId,
        payment_provider: PaymentProvider.STRIPE,
      });
    }

    this.logger.log(
      `Synced entitlement (type: ${access.accessType}, source: ${sourceTag}, plan: "${planData?.planName || "active"}", active: ${isActive}) for business ${businessId}`,
    );

    const saved = await this.subscriptionRepository.save(subscription);
    this.invalidateSubscriptionCache(businessId);
    return saved;
  }


  async syncFromCentralPackage(
    businessId: string,
    centralPackage: CentralPackage,
  ): Promise<PlanSubscription | null> {
    const plan = await this.planRepository.findOne({
      where: { name: centralPackage.packageName },
      relations: ["variants", "variants.tierLevel", "variants.prices"],
    });

    const variant = sortPlanVariantsByTier(plan?.variants)[0] || null;

    const expiresAt = new Date(centralPackage.expiresAt);
    const isExpired = expiresAt <= new Date();

    // Central packages are membership bundles; keep them on their own row so
    // a locally purchased plan is untouched.
    let subscription = await this.subscriptionRepository.findOne({
      where: {
        business: { id: businessId },
        source: PlanSubscriptionSource.MEMBERSHIP,
      },
      relations: ["planVariant"],
    });

    if (subscription) {
      if (variant) {
        subscription.planVariant = variant;
        subscription.planVariantId = variant.id;
      }
      subscription.status = isExpired
        ? SubscriptionStatus.EXPIRED
        : SubscriptionStatus.ACTIVE;
      subscription.isActive = !isExpired;
      subscription.expires_at = expiresAt;
      subscription.is_trial = false;
      subscription.source = PlanSubscriptionSource.MEMBERSHIP;
      subscription.autoRenew = false;
      subscription.nextBillingAt = null;
    } else {
      const activePrice =
        variant?.prices?.find((p) => p.isActive) || variant?.prices?.[0];
      subscription = this.subscriptionRepository.create({
        business: { id: businessId } as Business,
        planVariant: variant || undefined,
        planVariantId: variant?.id,
        price: activePrice || undefined,
        priceId: activePrice?.id,
        plan_type: this.mapPlanType(centralPackage.planName),
        starts_at: new Date(),
        expires_at: expiresAt,
        status: isExpired
          ? SubscriptionStatus.EXPIRED
          : SubscriptionStatus.ACTIVE,
        isActive: !isExpired,
        is_trial: false,
        source: PlanSubscriptionSource.MEMBERSHIP,
        transaction_id: `CENTRAL-${centralPackage.providerSubscriptionId}`,
        payment_provider:
          centralPackage.provider === "stripe"
            ? PaymentProvider.STRIPE
            : PaymentProvider.PAYPAL,
      });
    }

    const saved = await this.subscriptionRepository.save(subscription);
    this.invalidateSubscriptionCache(businessId);
    return saved;
  }

  /**
   * Map Central's `appPlan.source` onto one of our access sources. Anything
   * bundled with a membership is treated as membership access; a direct app
   * plan is still Central-owned (never `local`), so a locally purchased plan
   * keeps priority.
   */
  private resolveAppPlanSource(appPlan: {
    source?: string;
    membershipPlanName?: string;
  }): PlanSubscriptionSource {
    const source = (appPlan.source || "").toLowerCase();

    if (source === "trial") return PlanSubscriptionSource.TRIAL;
    if (
      source === "membership" ||
      source === "bundle" ||
      source === "webhook"
    ) {
      return PlanSubscriptionSource.MEMBERSHIP;
    }
    if (appPlan.membershipPlanName) {
      return PlanSubscriptionSource.MEMBERSHIP;
    }
    return PlanSubscriptionSource.CENTRAL;
  }

  private mapPlanType(planName: string): SubscriptionPlanType {
    const name = planName?.toLowerCase() || "";
    if (name.includes("annual") || name.includes("yearly")) {
      return SubscriptionPlanType.ANNUAL;
    }
    if (name.includes("quarterly")) {
      return SubscriptionPlanType.QUARTERLY;
    }
    return SubscriptionPlanType.MONTHLY;
  }

  async syncFromCentralProfile(
    businessId: string,
    email: string,
  ): Promise<void> {
    try {
      const centralUser = await this.mcomCentralService.getUserMembership({
        email,
      });

      if (!centralUser?.success || !centralUser?.data?.packages) {
        return;
      }

      const rewardsPackage = centralUser.data.packages.find(
        (p: any) =>
          (p.platformName === "MCOM Rewards" ||
            p.platform === "MCOM Rewards") &&
          p.status === "active",
      );

      if (rewardsPackage) {
        const mappedPackage: CentralPackage = {
          platform:
            rewardsPackage.platformName ||
            rewardsPackage.platform ||
            "MCOM Rewards",
          packageName: rewardsPackage.packageName,
          planName: rewardsPackage.packageName,
          status: rewardsPackage.status === "active" ? "active" : "inactive",
          limits: {},
          expiresAt:
            rewardsPackage.expiresAt ||
            new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          provider: rewardsPackage.provider || "stripe",
          providerSubscriptionId:
            rewardsPackage.providerSubscriptionId || "CENTRAL-PROFILE",
        };

        await this.syncFromCentralPackage(businessId, mappedPackage);
      }
    } catch (error) {
      this.logger.error(
        `Failed to sync subscription from Central profile for ${email}: ${error?.message}`,
        error?.stack,
      );
    }
  }
}
