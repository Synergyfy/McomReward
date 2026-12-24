import {
  EffectiveTierFeatureFlags,
  EffectiveTierQuotas,
} from "../../plans/utils/effective-entitlement.util";

export interface CapabilityUsageMetric {
  /** Enforced limit. `-1` means unlimited. */
  limit: number;
  used: number;
  /** Remaining allowance, or `-1` when unlimited. */
  remaining: number;
  unlimited: boolean;
}

export interface PointsUsageMetric extends CapabilityUsageMetric {
  extraPoints: number;
  addonPoints: number;
}

export interface StampsUsageMetric extends CapabilityUsageMetric {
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
  quotas: EffectiveTierQuotas;
  featureFlags: EffectiveTierFeatureFlags;
  usage: {
    campaigns: CapabilityUsageMetric;
    teamMembers: CapabilityUsageMetric;
    monthlyPoints: PointsUsageMetric;
    monthlyStamps: StampsUsageMetric;
  };
}
