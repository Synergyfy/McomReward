// --- Auth & Business DTOs ---

export interface BusinessLoginDto {
  email: string;
  password: string;
  turnstileToken?: string;
}

export interface User {
  role: string;
  name: string;
  isOnboarded: boolean;
  isEmailVerified: boolean;
  isSuperBusiness?: boolean;
}

export interface BusinessLoginResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface BusinessSignUpDto {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword?: string;
  referralCode?: string;
  provisionCode?: string;
}

export interface CreateBusinessDto {
  sectorId: string;
  categoryId: string;
  subCategoryId?: string | null;
  phone: string;
  address: string;
  website?: string;
  socialMedia?: { name: string; link: string }[];
  referralCapacity: "12+" | "25+" | "50+" | "100+";
  postalCode: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface Category {
  id: string;
  name: string;
  imageUrl?: string;
}

export interface Subcategory {
  id: string;
  name: string;
  imageUrl?: string;
}

export interface Business {
  id: string;
  name: string;
  imageUrl?: string;
}

// --- Business Profile ---

export interface BusinessProfile {
  id: string;
  /** Present when this business identity is linked to CHS through SSO. */
  mcomUserId?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  name: string;
  email: string;
  phone: string;
  address: string;
  postalCode?: string;
  website: string;
  profileImage?: string;
  banner?: string;
  description?: string | null;
  country?: string | null;
  businessType?: string | null;
  openingHours?: string | null;
  industry?: string | null;
  categoryLabel?: string | null;
  subCategoryLabel?: string | null;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  centralProfile?: Record<string, unknown> | null;
  centralProfileSyncedAt?: string | null;
  category?: { id: string; name: string; imageUrl?: string | null };
  sector?: { id: string; name: string; imageUrl?: string | null };
  subCategory?: { id: string; name: string; imageUrl?: string | null };
  socialMedia: { name: string; link: string }[];
  uniqueCode: string;
  role: string;
  referralCapacity: "12+" | "25+" | "50+" | "100+" | number;
  affiliateCode: string;
  referralPoints: string;
  reputationPoints: string;
  isDisabled: boolean;
  stripeCustomerId: string | null;
  totalPointsEarned: number;
  totalPointsRedeemed: number;
  isSuperBusiness?: boolean;
}

// --- Business Balances & Feature Usage ---

export interface BusinessMonthlyBalance {
  monthlyLimit: number;
  used: number;
  remaining: number;
  extraPoints: number;
  maxBuyable: number;
}

export interface TierUsageFeature {
  limit: number;
  used: number;
  remaining: number;
  extraPoints: number;
}

export interface TierUsageResponse {
  tierName: string;
  features: {
    campaigns: TierUsageFeature;
    teamMembers: TierUsageFeature;
    monthlyPoints: TierUsageFeature;
    monthlyStamps?: TierUsageFeature;
  };
}

export interface BusinessCapabilityUsageMetric {
  /** Enforced limit. `-1` means unlimited. */
  limit: number;
  used: number;
  /** Remaining allowance, or `-1` when unlimited. */
  remaining: number;
  unlimited: boolean;
}

export interface BusinessCapabilityPointsUsage
  extends BusinessCapabilityUsageMetric {
  extraPoints: number;
  addonPoints?: number;
}

export interface BusinessCapabilityStampsUsage
  extends BusinessCapabilityUsageMetric {
  extraStamps: number;
}

export interface BusinessCapabilitiesPlan {
  id: string | null;
  familyName: string | null;
  tier: string | null;
  displayName: string | null;
  status: string | null;
  isTrial: boolean;
  isSeasonal: boolean;
  expiresAt: string | null;
  source: string | null;
}

export interface BusinessCapabilitiesAccessPass {
  id: string;
  planId: string;
  name: string;
  expiresAt: string;
  daysRemaining: number;
}

export interface BusinessCapabilitiesResponse {
  isSuperBusiness: boolean;
  hasAccess: boolean;
  plan: BusinessCapabilitiesPlan | null;
  accessPass: BusinessCapabilitiesAccessPass | null;
  quotas: Record<string, number>;
  featureFlags: Record<string, boolean>;
  usage: {
    campaigns: BusinessCapabilityUsageMetric;
    teamMembers: BusinessCapabilityUsageMetric;
    monthlyPoints: BusinessCapabilityPointsUsage;
    monthlyStamps: BusinessCapabilityStampsUsage;
  };
}

// --- Business Setup Status (for onboarding guide) ---

export interface BusinessSetupStatus {
  hasReward: boolean;
  hasCampaign: boolean;
  hasStaff: boolean;
}

export interface PointPackageBalance {
  totalBalance: number;
}

export interface ReferralStatsResponseDto {
  referralCapacity: number;
  uploaded: number;
  remaining: number;
  percentage: number;
}
