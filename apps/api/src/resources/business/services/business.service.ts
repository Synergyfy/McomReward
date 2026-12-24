import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  Logger,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Between, MoreThanOrEqual } from "typeorm";
import { nanoid } from "nanoid";
import { Business } from "../entities/business.entity";
import {
  Referral,
  ReferralStatus,
} from "../../referral/entities/referral.entity";
import { BusinessCampaign } from "../../campaign/entities/business-campaign.entity";
import {
  BusinessPointPackage,
  BusinessPointPackageStatus,
} from "../../point-package/entities/business-point-package.entity";
import { Staff } from "../../staff/entities/staff.entity";
import { Network } from "../../network/entities/network.entity";
import {
  NetworkLocationTag,
  NetworkRelationshipTag,
} from "../../../common/enums/network-tags.enum";
import { ReferralService } from "../../referral/referral.service";
import { CreateBusinessDto } from "../dto/create-business.dto";
import { UpdateBusinessDto } from "../dto/update-business.dto";
import { OnboardingDto } from "../dto/onboarding.dto";
import { HashService } from "../../../common/hash/hash.service";
import { SectorService } from "../../sector/services/sector.service";
import { CategoryService } from "../../category/category.service";
import { SubcategoryService } from "../../subcategory/subcategory.service";
import { PaginationResult } from "../../../common/interfaces/pagination-result.interface";
import { PaymentHistoryService } from "../../payment-history/payment-history.service";
import {
  PointHistory,
  PointHistoryType,
} from "../../participant-campaign-balance/entities/point-history.entity";
import { SystemSettingService } from "../../system-setting/services/system-setting.service";
import { PaymentService } from "../../payment/payment.service";
import { MatchingPointService } from "../../matching-point/services/matching-point.service";
import { MatchingPointActivityType } from "../../matching-point/entities/matching-point-config.entity";

import { OtpService } from "../../otp/otp.service";
import { MailService } from "../../../mail/mail.service";
import { WalletService } from "../../wallet/wallet.service";
import { StampPackageService } from "../../stamp/services/stamp-package.service";
import { ProvisionService } from "../../provision/provision.service";
import { ProvisionType } from "../../provision/entities/provision.entity";
import { PlanSubscriptionService } from "../../plans/services/plan-subscription.service";
import {
  PlanType,
  SubscriptionPlanType,
} from "../../plans/entities/plan-subscription.entity";
import {
  CentralBusinessProfile,
  McomCentralService,
} from "../../sso/mcom-central.service";
import { AccessPassService } from "../../access-passes/access-pass.service";
import { formatPlanDisplayName } from "../../plans/utils/plan-display.util";
import { resolveEffectiveEntitlementConfiguration } from "../../plans/utils/effective-entitlement.util";
import {
  BusinessCapabilitiesResponse,
  CapabilityUsageMetric,
} from "../interfaces/business-capabilities.interface";

export type BusinessProfileView = Business & {
  description?: string | null;
  country?: string | null;
  businessType?: string | null;
  openingHours?: string | null;
  industry?: string | null;
  categoryLabel?: string | null;
  subCategoryLabel?: string | null;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  centralProfile?: CentralBusinessProfile | null;
  centralProfileSyncedAt?: string | null;
};

@Injectable()
export class BusinessService {
  private readonly logger = new Logger(BusinessService.name);

  constructor(
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    @InjectRepository(Referral)
    private readonly referralRepository: Repository<Referral>,
    private readonly hashService: HashService,
    private readonly sectorService: SectorService,
    private readonly categoryService: CategoryService,
    private readonly subcategoryService: SubcategoryService,
    private readonly paymentHistoryService: PaymentHistoryService,
    @InjectRepository(PointHistory)
    private readonly pointHistoryRepository: Repository<PointHistory>,
    private readonly systemSettingService: SystemSettingService,
    @InjectRepository(BusinessCampaign)
    private readonly businessCampaignRepository: Repository<BusinessCampaign>,
    @InjectRepository(Staff)
    private readonly staffRepository: Repository<Staff>,
    @InjectRepository(Network)
    private readonly networkRepository: Repository<Network>,
    private readonly paymentService: PaymentService,
    private readonly matchingPointService: MatchingPointService,
    private readonly referralService: ReferralService,
    private readonly otpService: OtpService,
    private readonly mailService: MailService,
    private readonly walletService: WalletService,
    private readonly stampPackageService: StampPackageService,
    @InjectRepository(BusinessPointPackage)
    private readonly businessPointPackageRepository: Repository<BusinessPointPackage>,
    private readonly provisionService: ProvisionService,
    private readonly planSubscriptionService: PlanSubscriptionService,
    private readonly mcomCentralService: McomCentralService,
    private readonly accessPassService: AccessPassService,
  ) {}

  private async generateAffiliateCode(): Promise<string> {
    let affiliateCode: string;
    let isUnique = false;
    while (!isUnique) {
      affiliateCode = Math.random().toString(36).substring(2, 11);
      const existingBusiness = await this.findByAffiliateCode(affiliateCode);
      if (!existingBusiness) {
        isUnique = true;
      }
    }
    return affiliateCode;
  }

  async create(createBusinessDto: CreateBusinessDto): Promise<Business> {
    const existingBusiness = await this.findByEmail(createBusinessDto.email);
    if (existingBusiness) {
      throw new ConflictException("Email already exists");
    }

    if (createBusinessDto.provisionCode) {
      const provision = await this.provisionService.findByCode(
        createBusinessDto.provisionCode,
      );
      if (!provision) throw new BadRequestException("Invalid provision code");
      if (provision.isRedeemed)
        throw new BadRequestException("Provision code already redeemed");
      if (new Date() > provision.expiresAt)
        throw new BadRequestException("Provision code expired");
    }

    const hashedPassword = await this.hashService.hashPassword(
      createBusinessDto.password,
    );
    const { confirmPassword, referralCode, provisionCode, ...rest } =
      createBusinessDto;

    let referrer: Business;
    if (referralCode) {
      referrer = await this.findByAffiliateCode(referralCode);
      if (!referrer) {
        throw new BadRequestException("Invalid referral code");
      }
    }

    // Use nanoid(9) for consistency with other entities
    const uniqueCode = nanoid(9);
    const affiliateCode = await this.generateAffiliateCode();

    const business = this.businessRepository.create({
      ...rest,
      password: hashedPassword,
      uniqueCode,
      affiliateCode,
      referredBy: referrer,
      relationshipTag: referrer ? NetworkRelationshipTag.AFFILIATE : null,
      isSuperBusiness: false,
    });
    const newBusiness = await this.businessRepository.save(business);

    // Create Business Wallet
    await this.walletService.createWallet(newBusiness);

    // Handle Provision Code
    if (provisionCode) {
      try {
        const provision = await this.provisionService.validateAndMarkRedeemed(
          provisionCode,
          newBusiness.id,
        );
        if (provision.type === ProvisionType.TIER_ACCESS) {
          const { tierId, durationDays } = provision.payload;
          // Tier access granted via provision
        }
      } catch (e) {
        console.error("Failed to redeem provision code for new business", e);
        // Swallow error to not break sign up flow, but user won't get reward.
        // In a real system we might retry or alert support.
      }
    }

    if (referrer) {
      // Create Business-to-Business Referral
      const referral = this.referralRepository.create({
        referrerBusiness: referrer,
        refereeBusiness: newBusiness,
        status: ReferralStatus.PENDING,
        // code can be referrer's affiliate code for tracking context
        code: referrer.affiliateCode || "system",
        refereeEmail: newBusiness.email,
      });
      await this.referralRepository.save(referral);

      // Search for an existing Network contact under the referrer with the same email
      const existingNetworkContact = await this.networkRepository.findOne({
        where: {
          business: { id: referrer.id },
          email: newBusiness.email,
        },
      });

      if (existingNetworkContact) {
        existingNetworkContact.relationshipTag =
          NetworkRelationshipTag.AFFILIATE;
        existingNetworkContact.onboardedBusinessId = newBusiness.id;
        existingNetworkContact.isOnboarded = true;
        existingNetworkContact.onboardedType = "business";
        await this.networkRepository.save(existingNetworkContact);
      }
    }

    // Send OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    await this.otpService.create(newBusiness.email, otp);
    try {
      await this.mailService.sendOtp(newBusiness.email, otp);
    } catch (mailError) {
      console.error(
        `Failed to send signup OTP email to ${newBusiness.email}:`,
        mailError,
      );
      newBusiness.otp = otp;
    }

    return newBusiness;
  }

  async onboarding(
    id: string,
    onboardingDto: OnboardingDto,
  ): Promise<Business> {
    const business = await this.findById(id);
    if (!business) {
      throw new NotFoundException("Business not found");
    }

    const { sectorId, categoryId, subCategoryId, referralCapacity, ...rest } =
      onboardingDto;

    // Transform referralCapacity: "12+" -> 12
    const transformedReferralCapacity = referralCapacity
      ? parseInt(referralCapacity.replace("+", ""), 10)
      : null;

    const sector = await this.sectorService.findOne(sectorId);
    if (!sector) {
      throw new NotFoundException("Sector not found");
    }

    let category = null;
    if (categoryId) {
      category = await this.categoryService.findOne(categoryId);
      if (!category) {
        throw new NotFoundException("Category not found");
      }
      if (category.sector.id !== sectorId) {
        throw new ConflictException(
          "Category does not belong to the selected sector",
        );
      }
    }

    let subCategory = null;
    if (subCategoryId) {
      subCategory = await this.subcategoryService.findOne(subCategoryId);
      if (!subCategory) {
        throw new NotFoundException("Subcategory not found");
      }
      if (subCategory.category.id !== categoryId) {
        throw new ConflictException(
          "Subcategory does not belong to the selected category",
        );
      }
    }

    const updatedBusiness = {
      ...business,
      ...rest,
      sector,
      category,
      subCategory,
      referralCapacity: transformedReferralCapacity,
    };

    const savedBusiness = await this.businessRepository.save(updatedBusiness);

    return savedBusiness;
  }

  async findByEmail(email: string): Promise<Business | undefined> {
    return this.businessRepository.findOne({ where: { email } });
  }

  async findByUniqueCode(uniqueCode: string): Promise<Business | undefined> {
    return this.businessRepository.findOne({ where: { uniqueCode } });
  }

  async findByAffiliateCode(
    affiliateCode: string,
  ): Promise<Business | undefined> {
    return this.businessRepository.findOne({ where: { affiliateCode } });
  }

  async getAffiliateCode(id: string): Promise<string> {
    const business = await this.findById(id);
    if (!business) {
      throw new NotFoundException("Business not found");
    }
    if (business.affiliateCode) {
      return business.affiliateCode;
    }
    const affiliateCode = await this.generateAffiliateCode();
    await this.businessRepository.update(id, { affiliateCode });
    return affiliateCode;
  }

  async findById(
    id: string,
    relations: string[] = [],
  ): Promise<Business | undefined> {
    return this.businessRepository.findOne({ where: { id }, relations });
  }

  async findAll(
    page: number,
    limit: number,
  ): Promise<PaginationResult<Business>> {
    const [data, total] = await this.businessRepository.findAndCount({
      order: { created_at: "DESC" },
      skip: (page - 1) * limit,
      take: limit,
      relations: ["sector", "category", "subCategory"],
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

  async findAllSuperBusinesses(
    page: number,
    limit: number,
  ): Promise<PaginationResult<Business>> {
    const [data, total] = await this.businessRepository.findAndCount({
      where: { isSuperBusiness: true },
      order: { created_at: "DESC" },
      skip: (page - 1) * limit,
      take: limit,
      relations: ["sector", "category", "subCategory"],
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

  async update(
    id: string,
    updateBusinessDto: UpdateBusinessDto,
  ): Promise<Business> {
    if (updateBusinessDto.email) {
      const existingBusiness = await this.findByEmail(updateBusinessDto.email);
      if (existingBusiness && existingBusiness.id !== id) {
        throw new ConflictException("Email already exists");
      }
    }

    const business = await this.findById(id, [
      "sector",
      "category",
      "subCategory",
    ]);
    if (!business) {
      throw new NotFoundException("Business not found");
    }

    const {
      sector: sectorId,
      category: categoryId,
      subCategory: subCategoryId,
      ...rest
    } = updateBusinessDto;

    let sector = business.sector;
    let category = business.category;
    let subCategory = business.subCategory;

    if (sectorId) {
      sector = await this.sectorService.findOne(sectorId);
      if (!sector) throw new NotFoundException("Sector not found");
    }

    if (categoryId) {
      category = await this.categoryService.findOne(categoryId);
      if (!category) throw new NotFoundException("Category not found");
      // If sector is changing or already exists, validation must match
      if (sector && category.sector && category.sector.id !== sector.id) {
        throw new BadRequestException(
          "Category does not belong to the selected Sector",
        );
      }
    }

    if (subCategoryId) {
      subCategory = await this.subcategoryService.findOne(subCategoryId);
      if (!subCategory) throw new NotFoundException("SubCategory not found");
      // If category is changing or already exists, validation must match
      if (
        category &&
        subCategory.category &&
        subCategory.category.id !== category.id
      ) {
        throw new BadRequestException(
          "SubCategory does not belong to the selected Category",
        );
      }
    }

    // Construct update object with explicit relations
    const updates: any = { ...rest };
    if (sectorId) updates.sector = sector;
    if (categoryId) updates.category = category;
    if (subCategoryId) updates.subCategory = subCategory;

    const updatedBusiness = this.businessRepository.merge(business, updates);
    await this.businessRepository.save(updatedBusiness);
    return this.findById(id, ["sector", "category", "subCategory"]);
  }

  async delete(id: string): Promise<void> {
    await this.businessRepository.delete(id);
  }

  async findAllParticipants(
    businessId: string,
    page: number,
    limit: number,
  ): Promise<PaginationResult<any>> {
    const business = await this.businessRepository.findOne({
      where: { id: businessId },
      relations: ["campaigns", "campaigns.participants"],
    });

    if (!business) {
      throw new NotFoundException("Business not found");
    }

    const allParticipants = business.campaigns.flatMap(
      (campaign) => campaign.participants,
    );
    const uniqueParticipants = [
      ...new Map(allParticipants.map((item) => [item["id"], item])).values(),
    ];
    const total = uniqueParticipants.length;
    const totalPages = Math.ceil(total / limit);
    const next = page < totalPages ? Number(page) + 1 : null;
    const previous = page > 1 ? Number(page) - 1 : null;

    const paginatedParticipants = uniqueParticipants.slice(
      (page - 1) * limit,
      page * limit,
    );

    return {
      data: paginatedParticipants,
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages,
      next,
      previous,
    };
  }

  async getOnboardingStatus(
    id: string,
  ): Promise<{ isOnboarded: boolean; missingFields: string[] }> {
    const business = await this.findById(id, [
      "sector",
      "category",
      "subCategory",
    ]);
    if (!business) {
      throw new NotFoundException("Business not found");
    }

    const missingFields = [];
    if (!business.sector) missingFields.push("sector");
    if (!business.category) missingFields.push("category");

    return {
      isOnboarded: missingFields.length === 0,
      missingFields,
    };
  }

  private async getCentralPackage(businessId: string): Promise<any> {
    try {
      const business = await this.findById(businessId);
      if (!business || !business.email) {
        return null;
      }
      const centralUser = await this.mcomCentralService.getUserMembership({
        email: business.email,
      });
      if (!centralUser?.success || !centralUser?.data?.packages) {
        return null;
      }
      return centralUser.data.packages.find(
        (p: any) =>
          (p.platformName === "MCOM Rewards" ||
            p.platform === "MCOM Rewards") &&
          p.status === "active",
      );
    } catch (error) {
      this.logger.error(
        `Failed to fetch subscription from MCOM Central for business ${businessId}: ${error?.message}`,
      );
      return null;
    }
  }

  /**
   * LOCAL-FIRST subscription truth.
   * Reads the Rewards DB membership (planVariant → plan/tierLevel, legacy tier
   * fallback). MCOM Solutions Central is NOT consulted here — billing actions
   * (initiate/confirm/webhook) write into the local membership, and all reads
   * + capability guards enforce from it.
   */
  async getSubscriptionLevel(id: string): Promise<any> {
    const activeSub =
      await this.planSubscriptionService.findActiveSubscription(id);
    if (activeSub && activeSub.planVariant) {
      const isExpired =
        (activeSub.expires_at && new Date(activeSub.expires_at) < new Date()) ||
        activeSub.status === "expired";
      const localPlanName = activeSub.planVariant?.plan?.name || "Free";
      const localTierName = activeSub.planVariant?.tierLevel?.name || null;
      // Render our catalogue name + variant (e.g. "Gold Pro"), never the label
      // Central sends for the bundled plan.
      const planName = activeSub.is_trial
        ? "14-Day Trial"
        : formatPlanDisplayName(localPlanName, localTierName) || localPlanName;
      const membershipLevel = localTierName;

      if (!isExpired) {
        return {
          tier: planName,
          planName,
          membershipLevel,
          planVariantId:
            activeSub.planVariant?.id || activeSub.planVariantId || null,
          status: activeSub.status || "active",
          expiresAt: activeSub.expires_at
            ? new Date(activeSub.expires_at).toISOString()
            : null,
          planType: activeSub.plan_type || "monthly",
          isTrial: activeSub.is_trial,
          features: activeSub.planVariant?.features || [],
        };
      }

      const accessPass = await this.accessPassService.findActiveForBusiness(id);
      if (accessPass) {
        return {
          tier: accessPass.planName,
          planName: accessPass.planName,
          membershipLevel: "ACCESS_PASS",
          planVariantId: null,
          status: "active",
          expiresAt: new Date(accessPass.expiresAt).toISOString(),
          planType: "access_pass",
          isTrial: false,
          features: accessPass.features || [],
        };
      }

      return {
        tier: planName,
        planName,
        membershipLevel,
        planVariantId:
          activeSub.planVariant?.id || activeSub.planVariantId || null,
        status: "expired",
        expiresAt: activeSub.expires_at
          ? new Date(activeSub.expires_at).toISOString()
          : null,
        planType: activeSub.plan_type || "monthly",
        isTrial: activeSub.is_trial,
        features: activeSub.planVariant?.features || [],
      };
    }

    const accessPass = await this.accessPassService.findActiveForBusiness(id);
    if (accessPass) {
      return {
        tier: accessPass.planName,
        planName: accessPass.planName,
        membershipLevel: "ACCESS_PASS",
        planVariantId: null,
        status: "active",
        expiresAt: new Date(accessPass.expiresAt).toISOString(),
        planType: "access_pass",
        isTrial: false,
        features: accessPass.features || [],
      };
    }

    return {
      tier: "Free",
      planName: "Free",
      membershipLevel: null,
      planVariantId: null,
      status: "none",
      expiresAt: null,
      planType: null,
      isTrial: false,
      features: [],
    };
  }

  async getBillingHistory(id: string) {
    return this.paymentHistoryService.findByBusiness(id);
  }

  private async getAggregatePointPackageBalance(
    businessId: string,
  ): Promise<{ total_balance: number }> {
    const packages = await this.businessPointPackageRepository.find({
      where: {
        business: { id: businessId },
        status: BusinessPointPackageStatus.ACTIVE,
      },
    });
    return {
      total_balance: packages.reduce(
        (total, pkg) => total + Number(pkg.remaining_points || 0),
        0,
      ),
    };
  }

  async getMonthlyPointBalance(businessId: string) {
    const business = await this.findById(businessId);
    const [subscriptions, accessPass] = await Promise.all([
      this.planSubscriptionService.findActiveSubscriptions(businessId),
      this.accessPassService.findActiveForBusiness(businessId),
    ]);
    const { configuration } = resolveEffectiveEntitlementConfiguration(
      subscriptions,
      accessPass,
    );
    const hasEntitlement = subscriptions.length > 0 || Boolean(accessPass);
    const monthlyAllowance = business?.isSuperBusiness
      ? -1
      : hasEntitlement
        ? configuration.quotas.monthlyPointsAllowance
        : 0;

    // Calculate start of current month
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const usedPoints = await this.pointHistoryRepository.sum("points", {
      business: { id: businessId },
      type: PointHistoryType.EARN,
      created_at: MoreThanOrEqual(startOfMonth),
    });

    const used = usedPoints || 0;
    const extraPoints = business?.extraPoints || 0;

    // Max buyable is strictly limited by the monthly allowance minus what has been used.
    const maxBuyable =
      monthlyAllowance === -1 ? 0 : Math.max(0, monthlyAllowance - used);

    return {
      monthlyLimit: monthlyAllowance,
      used: used,
      remaining:
        monthlyAllowance === -1
          ? -1
          : Math.max(0, monthlyAllowance + extraPoints - used),
      extraPoints: extraPoints,
      maxBuyable: maxBuyable,
    };
  }

  async getMonthlyStampBalance(businessId: string) {
    const [subscriptions, accessPass] = await Promise.all([
      this.planSubscriptionService.findActiveSubscriptions(businessId),
      this.accessPassService.findActiveForBusiness(businessId),
    ]);
    const { configuration } = resolveEffectiveEntitlementConfiguration(
      subscriptions,
      accessPass,
    );
    const hasEntitlement = subscriptions.length > 0 || Boolean(accessPass);
    const business = await this.findById(businessId);
    const monthlyAllowance = business?.isSuperBusiness
      ? -1
      : hasEntitlement
        ? configuration.quotas.monthlyStampsAllowance
        : 0;

    const packageBalance =
      await this.stampPackageService.getAggregateBalance(businessId);

    // Calculate start of current month
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const totalStampsAwardedResult = await this.pointHistoryRepository.sum(
      "stamps",
      {
        business: { id: businessId },
        type: PointHistoryType.STAMP_EARN,
        created_at: MoreThanOrEqual(startOfMonth),
      },
    );
    const totalStampsAwarded = totalStampsAwardedResult || 0;

    const packageStampsSpentResult = await this.pointHistoryRepository.sum(
      "stamps",
      {
        business: { id: businessId },
        type: PointHistoryType.BUSINESS_STAMP_SPENT,
        created_at: MoreThanOrEqual(startOfMonth),
      },
    );
    const packageStampsSpent = packageStampsSpentResult || 0;

    // Allowance used is total awarded minus what was covered by packages
    const allowanceUsed = Math.max(0, totalStampsAwarded - packageStampsSpent);
    const remainingAllowance = Math.max(0, monthlyAllowance - allowanceUsed);

    return {
      monthlyLimit: monthlyAllowance,
      used: allowanceUsed,
      remaining:
        monthlyAllowance === -1
          ? -1
          : remainingAllowance + packageBalance.total_balance,
      extraStamps: packageBalance.total_balance,
      maxBuyable: 0, // Placeholder, logic for buying limits if needed
    };
  }

  async getTotalSubscriptionPointBalance(businessId: string) {
    const [subscriptions, accessPass] = await Promise.all([
      this.planSubscriptionService.findActiveSubscriptions(businessId),
      this.accessPassService.findActiveForBusiness(businessId),
    ]);
    const activeSub =
      subscriptions.find(
        (subscription) =>
          subscription.plan_type !== SubscriptionPlanType.SEASONAL,
      ) ??
      subscriptions[0] ??
      null;
    const rewardsPackage = activeSub
      ? null
      : await this.getCentralPackage(businessId);
    const { configuration } = resolveEffectiveEntitlementConfiguration(
      subscriptions,
      accessPass,
    );

    if (!activeSub && !rewardsPackage && !accessPass) {
      return {
        totalAllowance: 0,
        totalUsed: 0,
        balance: 0,
      };
    }

    const monthlyAllowance = configuration.quotas.monthlyPointsAllowance;

    const startDate = activeSub?.starts_at
      ? new Date(activeSub.starts_at)
      : accessPass
        ? new Date(accessPass.startsAt)
        : rewardsPackage?.createdAt
          ? new Date(rewardsPackage.createdAt)
          : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const endDate = activeSub?.expires_at
      ? new Date(activeSub.expires_at)
      : accessPass
        ? new Date(accessPass.expiresAt)
        : rewardsPackage?.expiresAt
          ? new Date(rewardsPackage.expiresAt)
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    // When an active plan exists it is the authority; the Central package is
    // only a fallback for legacy accounts without a local subscription row.
    const isAnnual = activeSub
      ? activeSub.plan_type === PlanType.ANNUAL
      : rewardsPackage?.packageName?.toLowerCase().includes("annual");
    const durationMonths = isAnnual ? 12 : 1;

    const totalAllowance =
      monthlyAllowance === -1 ? -1 : monthlyAllowance * durationMonths;

    const usedPoints = await this.pointHistoryRepository.sum("points", {
      business: { id: businessId },
      type: PointHistoryType.EARN,
      created_at: Between(startDate, endDate),
    });

    const totalUsed = usedPoints || 0;

    return {
      totalAllowance,
      totalUsed,
      balance: totalAllowance === -1 ? -1 : totalAllowance - totalUsed,
    };
  }

  async buyExtraPoints(businessId: string, points: number, provider: string) {
    const status = await this.getMonthlyPointBalance(businessId);

    if (points <= 0) {
      throw new BadRequestException("Points must be greater than 0");
    }

    if (points > status.maxBuyable) {
      throw new BadRequestException(
        `You cannot exceed your monthly limit. Max you can buy is ${status.maxBuyable}.`,
      );
    }

    // Get Cost Per Point from System Settings
    const costPerPointSetting =
      await this.systemSettingService.get("POINT_PRICE_GBP");

    if (!costPerPointSetting || parseFloat(costPerPointSetting) <= 0) {
      throw new BadRequestException(
        "Top-ups are currently disabled. Please contact support.",
      );
    }

    const costPerPoint = parseFloat(costPerPointSetting);
    const totalCost = points * costPerPoint;

    const paymentResult = await this.paymentService.initiatePointPurchase(
      { id: businessId },
      points,
      totalCost,
      provider,
    );

    return {
      success: true,
      ...paymentResult,
      cost: totalCost,
      currency: "GBP",
    };
  }

  async confirmPointPurchase(
    businessId: string,
    transactionId: string,
    provider: string,
  ) {
    const verification = await this.paymentService.verifyPointPurchase(
      { id: businessId },
      transactionId,
      provider,
    );

    if (verification.status === "succeeded") {
      // Credit Extra Points
      await this.businessRepository.increment(
        { id: businessId },
        "extraPoints",
        verification.points,
      );

      // Add Point History
      const pointHistory = this.pointHistoryRepository.create({
        business: { id: businessId },
        type: PointHistoryType.PURCHASED_EXTRA,
        points: verification.points,
        description: `Purchased ${verification.points} extra points`,
      });
      await this.pointHistoryRepository.save(pointHistory);

      // Generate invoice record + admin audit trail for the purchase
      const invoice = {
        invoiceNumber: `INV-${Date.now()}-${businessId.slice(0, 8).toUpperCase()}`,
        businessId,
        points: verification.points,
        amount: verification.amount,
        currency: "GBP",
        transactionId,
        provider,
        issuedAt: new Date().toISOString(),
        pointHistoryId: pointHistory.id,
      };
      this.logger.log(
        `Invoice ${invoice.invoiceNumber}: Business ${businessId} purchased ${verification.points} points for £${verification.amount} (${provider}:${transactionId})`,
      );

      return {
        success: true,
        pointsPurchased: verification.points,
        newBalance: await this.getMonthlyPointBalance(businessId),
        invoice,
      };
    } else {
      throw new BadRequestException("Payment verification failed");
    }
  }

  async resetMonthlyPoints(businessId: string) {
    await this.businessRepository.update(businessId, { extraPoints: 0 });
    return { success: true, message: "Monthly points reset successfully" };
  }

  async getPointPurchaseConfig(businessId: string) {
    const status = await this.getMonthlyPointBalance(businessId);
    const costPerPointSetting =
      await this.systemSettingService.get("POINT_PRICE_GBP");
    const costPerPoint = costPerPointSetting
      ? parseFloat(costPerPointSetting)
      : 0;

    return {
      maxBuyablePoints: status.maxBuyable,
      costPerPoint: costPerPoint,
      currency: "GBP",
    };
  }
  async getOwnProfile(id: string): Promise<BusinessProfileView> {
    const business = await this.findById(id, [
      "sector",
      "category",
      "subCategory",
    ]);
    if (!business) {
      throw new NotFoundException("Business not found");
    }

    const central = business.mcomUserId
      ? await this.mcomCentralService.fetchEcosystemBusinessProfile(
          business.mcomUserId,
        )
      : null;

    if (!central) {
      return Object.assign(business, {
        description: null,
        country: null,
        businessType: null,
        openingHours: null,
        industry: business.sector?.name ?? null,
        categoryLabel: business.category?.name ?? null,
        subCategoryLabel: business.subCategory?.name ?? null,
        logoUrl: null,
        bannerUrl: null,
        centralProfile: null,
        centralProfileSyncedAt: null,
      });
    }

    const centralText = (value: unknown): string | null => {
      if (typeof value !== "string") return null;
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : null;
    };

    const nextName = centralText(central.businessName);
    const nextEmail = centralText(central.email);
    const patch: Partial<Business> = {};

    if (nextName && nextName !== business.name) {
      patch.name = nextName;
    }

    if (nextEmail && nextEmail !== business.email) {
      const emailOwner = await this.businessRepository.findOne({
        where: { email: nextEmail },
      });
      if (!emailOwner || emailOwner.id === business.id) {
        patch.email = nextEmail;
      }
    }

    const syncNullable = (
      key: "phone" | "address" | "postalCode" | "website",
      sourceValue: unknown,
    ) => {
      if (!(key in business) && sourceValue === undefined) return;
      const nextValue = centralText(sourceValue);
      if ((business[key] ?? null) !== nextValue) {
        (patch as Record<string, unknown>)[key] = nextValue;
      }
    };

    if ("phone" in central) syncNullable("phone", central.phone);
    if ("address" in central) syncNullable("address", central.address);
    if ("postcode" in central) syncNullable("postalCode", central.postcode);
    if ("website" in central) syncNullable("website", central.website);

    if (Object.keys(patch).length > 0) {
      const updated = this.businessRepository.merge(business, patch);
      await this.businessRepository.save(updated);
    }

    const synced = await this.findById(id, [
      "sector",
      "category",
      "subCategory",
    ]);
    const profile = (synced ?? business) as BusinessProfileView;

    if (nextName) profile.name = nextName;
    if (nextEmail) profile.email = nextEmail;
    if ("phone" in central) profile.phone = centralText(central.phone);
    if ("address" in central) profile.address = centralText(central.address);
    if ("postcode" in central) {
      profile.postalCode = centralText(central.postcode);
    }
    if ("website" in central) profile.website = centralText(central.website);

    profile.description = centralText(central.description);
    profile.country = centralText(central.country);
    profile.businessType = centralText(central.businessType);
    profile.openingHours = centralText(central.openingHours);
    profile.industry =
      centralText(central.industry) ?? profile.sector?.name ?? null;
    profile.categoryLabel =
      centralText(central.category) ?? profile.category?.name ?? null;
    profile.subCategoryLabel =
      centralText(central.subCategory) ?? profile.subCategory?.name ?? null;
    profile.logoUrl = centralText(central.logoUrl);
    profile.bannerUrl = centralText(central.bannerUrl);
    profile.centralProfile = central;
    profile.centralProfileSyncedAt = new Date().toISOString();

    return profile;
  }

  async getBusinessCapabilities(
    businessId: string,
  ): Promise<BusinessCapabilitiesResponse> {
    const business = await this.findById(businessId);
    if (!business) {
      throw new NotFoundException("Business not found");
    }

    const [subscriptions, accessPass] = await Promise.all([
      this.planSubscriptionService.findActiveSubscriptions(businessId),
      this.accessPassService.findActiveForBusiness(businessId),
    ]);

    const resolution = resolveEffectiveEntitlementConfiguration(
      subscriptions,
      accessPass,
    );
    const isSuperBusiness = business.isSuperBusiness === true;
    const hasAccess =
      isSuperBusiness || subscriptions.length > 0 || Boolean(accessPass);

    const quotas = { ...resolution.configuration.quotas };
    const featureFlags = { ...resolution.configuration.featureFlags };

    if (isSuperBusiness) {
      for (const key of Object.keys(quotas)) quotas[key] = -1;
      for (const key of Object.keys(featureFlags)) featureFlags[key] = true;
    } else if (!hasAccess) {
      for (const key of Object.keys(quotas)) quotas[key] = 0;
      for (const key of Object.keys(featureFlags)) featureFlags[key] = false;
    }

    const standardSub = resolution.standardSubscription;
    const planVariant = standardSub?.planVariant;
    const familyName = planVariant?.plan?.name ?? null;
    const tier = planVariant?.tierLevel?.name ?? null;
    const displayName = standardSub?.is_trial
      ? "14-Day Trial"
      : (formatPlanDisplayName(familyName, tier) ??
        familyName ??
        accessPass?.planName ??
        null);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      activeCampaignsCount,
      teamMembersCount,
      pointsAwarded,
      stampsAwarded,
      packageStampsSpent,
      packageBalance,
      pointPackageBalance,
    ] = await Promise.all([
      this.businessCampaignRepository.count({
        where: {
          business: { id: businessId },
          disabled: false,
          end_date: MoreThanOrEqual(now),
        },
      }),
      this.staffRepository.count({
        where: {
          business: { id: businessId },
        },
      }),
      this.pointHistoryRepository
        .sum("points", {
          business: { id: businessId },
          type: PointHistoryType.EARN,
          created_at: MoreThanOrEqual(startOfMonth),
        })
        .then((value) => value || 0),
      this.pointHistoryRepository
        .sum("stamps", {
          business: { id: businessId },
          type: PointHistoryType.STAMP_EARN,
          created_at: MoreThanOrEqual(startOfMonth),
        })
        .then((value) => value || 0),
      this.pointHistoryRepository
        .sum("stamps", {
          business: { id: businessId },
          type: PointHistoryType.BUSINESS_STAMP_SPENT,
          created_at: MoreThanOrEqual(startOfMonth),
        })
        .then((value) => value || 0),
      this.stampPackageService.getAggregateBalance(businessId),
      this.getAggregatePointPackageBalance(businessId),
    ]);

    const toMetric = (limit: number, used: number): CapabilityUsageMetric => ({
      limit,
      used,
      remaining: limit === -1 ? -1 : Math.max(0, limit - used),
      unlimited: limit === -1,
    });

    const pointsLimit = quotas.monthlyPointsAllowance;
    const extraPoints = business.extraPoints || 0;
    const addonPoints = pointPackageBalance?.total_balance || 0;
    const stampAllowanceUsed = Math.max(0, stampsAwarded - packageStampsSpent);
    const stampsLimit = quotas.monthlyStampsAllowance;
    const extraStamps = packageBalance?.total_balance || 0;

    const accessPassSummary = accessPass
      ? {
          id: accessPass.id,
          planId: accessPass.planId,
          name: accessPass.planName,
          expiresAt: new Date(accessPass.expiresAt).toISOString(),
          daysRemaining: Math.max(
            0,
            Math.ceil(
              (new Date(accessPass.expiresAt).getTime() - Date.now()) /
                (1000 * 60 * 60 * 24),
            ),
          ),
        }
      : null;

    return {
      isSuperBusiness,
      hasAccess,
      plan: standardSub
        ? {
            id: planVariant?.plan?.id ?? planVariant?.planId ?? null,
            familyName,
            tier,
            displayName,
            status: standardSub.status ?? "active",
            isTrial: Boolean(standardSub.is_trial),
            isSeasonal:
              standardSub.plan_type === SubscriptionPlanType.SEASONAL ||
              resolution.seasonalSubscriptions.length > 0,
            expiresAt: standardSub.expires_at
              ? new Date(standardSub.expires_at).toISOString()
              : null,
            source: standardSub.source ?? null,
          }
        : null,
      accessPass: accessPassSummary,
      quotas,
      featureFlags,
      usage: {
        campaigns: toMetric(quotas.maxActiveCampaigns, activeCampaignsCount),
        teamMembers: toMetric(quotas.maxTeamMembers, teamMembersCount),
        monthlyPoints: {
          ...toMetric(pointsLimit, pointsAwarded),
          remaining:
            pointsLimit === -1
              ? -1
              : Math.max(0, pointsLimit + extraPoints - pointsAwarded) +
                addonPoints,
          extraPoints,
          addonPoints,
        },
        monthlyStamps: {
          ...toMetric(stampsLimit, stampAllowanceUsed),
          remaining:
            stampsLimit === -1
              ? -1
              : Math.max(0, stampsLimit - stampAllowanceUsed) + extraStamps,
          extraStamps,
        },
      },
    };
  }

  async getTierUsage(businessId: string) {
    const capabilities = await this.getBusinessCapabilities(businessId);
    const tierName = capabilities.isSuperBusiness
      ? "Super Business"
      : capabilities.hasAccess
        ? capabilities.plan?.displayName ||
          capabilities.accessPass?.name ||
          "Standard"
        : "Free";

    return {
      tierName,
      features: {
        campaigns: {
          limit: capabilities.usage.campaigns.limit,
          used: capabilities.usage.campaigns.used,
          remaining: capabilities.usage.campaigns.remaining,
          extraPoints: 0,
        },
        teamMembers: {
          limit: capabilities.usage.teamMembers.limit,
          used: capabilities.usage.teamMembers.used,
          remaining: capabilities.usage.teamMembers.remaining,
          extraPoints: 0,
        },
        monthlyPoints: {
          limit: capabilities.usage.monthlyPoints.limit,
          used: capabilities.usage.monthlyPoints.used,
          remaining: capabilities.usage.monthlyPoints.remaining,
          extraPoints: capabilities.usage.monthlyPoints.extraPoints,
        },
        monthlyStamps: {
          limit: capabilities.usage.monthlyStamps.limit,
          used: capabilities.usage.monthlyStamps.used,
          remaining: capabilities.usage.monthlyStamps.remaining,
          extraPoints: capabilities.usage.monthlyStamps.extraStamps,
        },
      },
    };
  }
  async getReferralStats(businessId: string) {
    const business = await this.findById(businessId);
    if (!business) {
      throw new NotFoundException("Business not found");
    }

    const uploadedCount = await this.businessRepository.manager.count(
      "Network",
      {
        where: {
          business: { id: businessId },
        },
      },
    );

    const capacity = business.referralCapacity || 0;
    const remaining = Math.max(0, capacity - uploadedCount);
    const percentage = capacity > 0 ? (uploadedCount / capacity) * 100 : 0;

    return {
      referralCapacity: capacity,
      uploaded: uploadedCount,
      remaining: remaining,
      percentage: parseFloat(percentage.toFixed(2)),
    };
  }
}
