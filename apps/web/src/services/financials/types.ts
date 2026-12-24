// Paginated response wrapper
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  next: number | null;
  previous: number | null;
}

export interface TierQuotas {
  maxActiveCampaigns: number;
  maxRewardsPerCampaign: number;
  monthlyPointsAllowance: number;
  monthlyStampsAllowance: number;
  monthlyRewardBudget: number;
  maxTeamMembers: number;
}

export interface TierFeatureFlags {
  canCreateCampaignFromScratch: boolean;
  canEditAdminTemplates: boolean;
  hasAccessToAdvancedAnalytics: boolean;
  canUpdateReward: boolean;
  canCreateRewardFromScratch: boolean;
}

export interface TierProgressBonuses {
  [key: string]: number;
}

export interface ProgressionConditions {
  minCampaignsCreated?: number;
  minRewardsCreated?: number;
  minPointsUsed?: number;
  minCustomerScans?: number;
  minParticipants?: number;
  minCustomerInteractions?: number;
  minDaysActive?: number;
  profileCompleted?: boolean;
  kycVerified?: boolean;
}

export interface ProgressionBenefits {
  quotas?: Partial<TierQuotas>;
  featureFlags?: Partial<TierFeatureFlags>;
  bonusPoints?: number;
  unlockNextTierPreview?: {
    percentNextTierPoints?: number;
    additionalTeamMembers?: number;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any;
  };
}

export interface ProgressionLevel {
  conditions: ProgressionConditions;
  benefits: ProgressionBenefits;
}

export interface SeasonalVariant {
  price?: number;
  stripe_price_id?: string;
  paypal_plan_id?: string;
  quotas?: Partial<TierQuotas>;
  featureFlags?: Partial<TierFeatureFlags>;
  progressBonuses?: Partial<TierProgressBonuses>;
  pro?: Partial<ProgressionLevel>;
  pro_plus?: Partial<ProgressionLevel>;
}

export interface TrialConfiguration {
  quotas?: Partial<TierQuotas>;
  featureFlags?: Partial<TierFeatureFlags>;
}

export interface TierConfiguration {
  quotas: TierQuotas;
  featureFlags: TierFeatureFlags;
  progressBonuses?: TierProgressBonuses;
  pro?: ProgressionLevel;
  pro_plus?: ProgressionLevel;
  winter?: SeasonalVariant;
  summer?: SeasonalVariant;
  autumn?: SeasonalVariant;
  spring?: SeasonalVariant;
  trial?: TrialConfiguration;
}

export interface Season {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  description: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
  createdAt: string;
  updatedAt: string;
}

export interface SeasonCreateInput {
  name: string;
  startDate: string;
  endDate: string;
  description?: string;
  textColor?: string;
  bgColor?: string;
  borderColor?: string;
}

export interface SeasonUpdateInput {
  name?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  textColor?: string;
  bgColor?: string;
  borderColor?: string;
}

export interface Tier {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  name: string;
  type: 'standard' | 'seasonal';
  season_id?: string;
  season?: Season;
  startDate?: string;
  endDate?: string;
  fixedPrice?: string;
  monthlyPrice: string;
  annualPrice: string;
  quarterlyPrice: string;
  features: string[];
  status: string;
  stripeMonthlyPriceId: string;
  stripeQuarterlyPriceId: string;
  stripeAnnualPriceId: string;
  paypalMonthlyPlanId: string;
  paypalQuarterlyPlanId: string;
  paypalAnnualPlanId: string;
  qrCodeCount: number;
  description?: string;
  includesNfc?: boolean;
  configuration: TierConfiguration;
}

export interface TierCreateInput {
  name: string;
  type?: 'standard' | 'seasonal';
  season_id?: string;
  fixed_price?: number;
  monthly_price: number;
  quarterly_price: number;
  annual_price: number;
  features: string[];
  configuration: TierConfiguration;
}

export interface TierUpdateInput {
  name?: string;
  type?: 'standard' | 'seasonal';
  season_id?: string;
  fixed_price?: number;
  monthly_price?: number;
  quarterly_price?: number;
  annual_price?: number;
  features?: string[];
  configuration?: TierConfiguration;
}

// Membership and Payment history types returned by `/payment-history` endpoint
export interface Membership {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  userId: string;
  userType: string;
  status: string;
  planType: string;
  startsAt: string;
  expiresAt: string;
  isTrial: boolean;
  tier: Tier;
}

export interface PaymentHistoryItem {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  userId: string;
  userType: string;
  amount: string;
  paymentProvider: string;
  transactionId: string;
  status: string;
  membership: Membership;
}

export interface PaymentHistorySearchParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  payment_provider?: string;
  user_type?: string;
  purchase_type?: string;
  min_amount?: number;
  max_amount?: number;
  sort?: 'ASC' | 'DESC';
}

export interface PointPackage {
  id: string;
  name: string;
  description: string;
  points: number;
  price: number;
  currency: string;
  plans: Array<{ id: string; name: string; slug?: string }>;
  planVariants?: Array<{
    id: string;
    plan?: { id: string; name: string; slug?: string };
    tierLevel?: { id: string; name: string; sortOrder?: number };
  }>;
  accessPasses?: Array<{ id: string; name: string; durationDays?: number }>;
  isActive: boolean;
  is_active?: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface PointPackageCreateInput {
  name: string;
  description?: string;
  points: number;
  price: number;
  currency?: string;
  plan_ids?: string[]; // Keep snake_case for API input
  plan_variant_ids?: string[]; // Preferred variant-level targeting
  access_pass_ids?: string[]; // Access pass targeting
  is_active?: boolean; // Keep snake_case for API input
}

export interface PointPackageUpdateInput {
  name?: string;
  description?: string;
  points?: number;
  price?: number;
  currency?: string;
  plan_ids?: string[]; // Keep snake_case for API input
  plan_variant_ids?: string[]; // Preferred variant-level targeting
  access_pass_ids?: string[]; // Access pass targeting
  is_active?: boolean; // Keep snake_case for API input
}

export interface StampPackage {
  id: string;
  name: string;
  stamps: number;
  price: number;
  is_active: boolean;
  plans?: Array<{ id: string; name: string; slug?: string }>;
  planVariants?: Array<{
    id: string;
    plan?: { id: string; name: string; slug?: string };
    tierLevel?: { id: string; name: string; sortOrder?: number };
  }>;
  accessPasses?: Array<{ id: string; name: string; durationDays?: number }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface StampPackageCreateInput {
  name: string;
  stamps: number;
  price: number;
  is_active?: boolean;
  plan_ids?: string[];
  plan_variant_ids?: string[];
  access_pass_ids?: string[];
}

export interface StampPackageUpdateInput {
  name?: string;
  stamps?: number;
  price?: number;
  is_active?: boolean;
  plan_ids?: string[];
  plan_variant_ids?: string[];
  access_pass_ids?: string[];
}