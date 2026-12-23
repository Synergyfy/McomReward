import { PlanSubscription, SubscriptionPlanType } from "../entities/plan-subscription.entity";
import { AccessPassSubscription } from "../../access-passes/entities/access-pass-subscription.entity";
import {
  TierFeatureFlags,
  TierQuotas,
} from "../interfaces/plan-config.interface";

export interface RawCapabilityConfiguration {
  quotas?: Record<string, unknown>;
  featureFlags?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface EffectiveTierQuotas extends TierQuotas {
  [key: string]: number;
}

export interface EffectiveTierFeatureFlags extends TierFeatureFlags {
  [key: string]: boolean;
}

export interface EffectiveCapabilityConfiguration {
  quotas: EffectiveTierQuotas;
  featureFlags: EffectiveTierFeatureFlags;
}

export interface EffectiveEntitlementResolution {
  configuration: EffectiveCapabilityConfiguration;
  rawConfiguration: RawCapabilityConfiguration | null;
  standardSubscription: PlanSubscription | null;
  seasonalSubscriptions: PlanSubscription[];
}

const DEFAULT_QUOTAS: TierQuotas = {
  maxActiveCampaigns: -1,
  maxRewardsPerCampaign: -1,
  monthlyPointsAllowance: -1,
  monthlyStampsAllowance: -1,
  monthlyRewardBudget: -1,
  maxTeamMembers: -1,
  maxRewardPoints: -1,
};

const DEFAULT_FEATURE_FLAGS: TierFeatureFlags = {
  canCreateCampaignFromScratch: true,
  canCreateRewardFromScratch: true,
  canEditAdminTemplates: true,
  hasAccessToAdvancedAnalytics: true,
  canUpdateReward: true,
};

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  return value as Record<string, unknown>;
}

/**
 * Convert a persisted plan variant configuration, access pass configuration
 * or entitlement payload into the raw capability shape understood by the
 * resolver. Only `quotas` and `featureFlags` are meaningful to enforcement;
 * unrelated metadata is preserved but ignored when normalising.
 */
export function asRawCapabilityConfiguration(
  configuration: unknown,
): RawCapabilityConfiguration | null {
  const record = asRecord(configuration);
  if (!record) return null;

  const quotas = asRecord(record.quotas);
  const featureFlags = asRecord(record.featureFlags);

  return {
    ...record,
    ...(quotas ? { quotas } : {}),
    ...(featureFlags ? { featureFlags } : {}),
  };
}

/**
 * Layer an override configuration (plan variant or seasonal plan) over a base
 * configuration (access pass or standard plan). Explicit values from the
 * override win, including `false` flags, while anything the override leaves
 * out is filled by the base.
 */
export function mergeRawCapabilityConfigurations(
  base: RawCapabilityConfiguration | null | undefined,
  override: RawCapabilityConfiguration | null | undefined,
): RawCapabilityConfiguration {
  return {
    ...(base ?? {}),
    ...(override ?? {}),
    quotas: {
      ...(base?.quotas ?? {}),
      ...(override?.quotas ?? {}),
    },
    featureFlags: {
      ...(base?.featureFlags ?? {}),
      ...(override?.featureFlags ?? {}),
    },
  };
}

export function normalizeCapabilityConfiguration(
  raw?: RawCapabilityConfiguration | null,
): EffectiveCapabilityConfiguration {
  const quotas: Record<string, number> = { ...DEFAULT_QUOTAS };
  const rawFlags = raw?.featureFlags ?? {};
  const featureFlags: Record<string, boolean> = { ...DEFAULT_FEATURE_FLAGS };

  for (const [key, value] of Object.entries(raw?.quotas ?? {})) {
    if (typeof value === "number" && Number.isFinite(value)) {
      quotas[key] = value;
    } else if (
      typeof value === "string" &&
      value.trim() !== "" &&
      Number.isFinite(Number(value))
    ) {
      quotas[key] = Number(value);
    }
  }

  for (const [key, value] of Object.entries(rawFlags)) {
    if (typeof value === "boolean") {
      featureFlags[key] = value;
    }
  }

  return {
    quotas: quotas as EffectiveTierQuotas,
    featureFlags: featureFlags as EffectiveTierFeatureFlags,
  };
}

/**
 * Read the enforced configuration for a plan subscription. `PlanVariant` is
 * the admin-configured source of truth; the tier-level fallbacks remain for
 * legacy rows that stored configuration on the old tier entity.
 */
export function extractSubscriptionCapabilityConfiguration(
  subscription?: PlanSubscription | null,
): RawCapabilityConfiguration | null {
  const variant = subscription?.planVariant;
  if (!variant) return null;

  const variantConfiguration = asRawCapabilityConfiguration(
    variant.configuration,
  );
  if (variantConfiguration) return variantConfiguration;

  const tierLevelConfiguration = asRawCapabilityConfiguration(
    (variant.tierLevel as unknown as { configuration?: unknown } | undefined)
      ?.configuration,
  );
  if (tierLevelConfiguration) return tierLevelConfiguration;

  return asRawCapabilityConfiguration(
    (
      variant.plan as unknown as
        | { tierLevel?: { configuration?: unknown } }
        | undefined
    )?.tierLevel?.configuration,
  );
}

/**
 * Resolve the effective capabilities a business receives from its active plan
 * subscription(s) and active access pass.
 *
 * Precedence (matches the existing product rules and tests):
 *   1. Active access pass is the standalone base entitlement.
 *   2. The active standard plan variant layers on top of the access pass,
 *      overriding any explicit values it defines.
 *   3. Seasonal plan subscriptions layer on top as overrides.
 *   4. When there is no plan or pass, a seasonal subscription is the base.
 *
 * Explicit feature flags from the admin configuration are always respected
 * (including `false`). Missing flags default to enabled and missing numeric
 * quotas default to unlimited (-1) to preserve legacy plan/pass behaviour.
 */
export function resolveEffectiveEntitlementConfiguration(
  subscriptions: PlanSubscription[],
  accessPass: AccessPassSubscription | null,
): EffectiveEntitlementResolution {
  const seasonalSubscriptions = subscriptions.filter(
    (subscription) =>
      subscription.plan_type === SubscriptionPlanType.SEASONAL,
  );
  const nonSeasonal = subscriptions.find(
    (subscription) =>
      subscription.plan_type !== SubscriptionPlanType.SEASONAL,
  );
  // Preserve legacy behaviour where the first row is treated as the base
  // subscription when only seasonal rows exist.
  const standardSubscription =
    nonSeasonal ?? subscriptions[0] ?? null;

  let raw: RawCapabilityConfiguration | null = asRawCapabilityConfiguration(
    accessPass?.configuration,
  );

  const standardConfiguration =
    extractSubscriptionCapabilityConfiguration(standardSubscription);
  if (standardConfiguration) {
    raw = raw
      ? mergeRawCapabilityConfigurations(raw, standardConfiguration)
      : mergeRawCapabilityConfigurations(null, standardConfiguration);
  }

  // If the only base entitlement was an access pass, every seasonal plan
  // layers on top. When there was no base at all, the first seasonal row was
  // already applied as the base via standardSubscription above; guard against
  // re-applying it unnecessarily (merging is idempotent either way).
  for (const seasonalSubscription of seasonalSubscriptions) {
    if (
      !nonSeasonal &&
      standardSubscription === seasonalSubscription
    ) {
      continue;
    }
    const seasonalConfiguration =
      extractSubscriptionCapabilityConfiguration(seasonalSubscription);
    if (!seasonalConfiguration) continue;
    raw = raw
      ? mergeRawCapabilityConfigurations(raw, seasonalConfiguration)
      : mergeRawCapabilityConfigurations(null, seasonalConfiguration);
  }

  return {
    configuration: normalizeCapabilityConfiguration(raw),
    rawConfiguration: raw,
    standardSubscription,
    seasonalSubscriptions,
  };
}
