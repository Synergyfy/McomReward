import type { AdminPlan, AdminPlanVariant } from '@/services/admin/plans';

const TIER_LABELS: Record<string, string> = {
  STANDARD: 'Standard',
  PRO: 'Pro',
  PRO_PLUS: 'Pro+',
};

const TIER_ORDER: Record<string, number> = {
  STANDARD: 1,
  PRO: 2,
  PRO_PLUS: 3,
};

interface TieredVariant {
  tierLevel?: {
    name?: string | null;
    sortOrder?: number | null;
  } | null;
}

export function getVariantTierOrder(variant?: TieredVariant | null): number {
  const name = variant?.tierLevel?.name?.toUpperCase();
  if (name && TIER_ORDER[name] !== undefined) return TIER_ORDER[name];

  const sortOrder = variant?.tierLevel?.sortOrder;
  if (typeof sortOrder === 'number' && Number.isFinite(sortOrder)) {
    return sortOrder;
  }

  return 99;
}

/**
 * Plans always present variants in Standard → Pro → Pro+ order, regardless
 * of the order returned by the API or stored in the database.
 */
export function sortPlanVariantsByTier<T extends TieredVariant>(
  variants?: T[] | null,
): T[] {
  if (!variants || variants.length === 0) return [];
  return [...variants].sort(
    (a, b) => getVariantTierOrder(a) - getVariantTierOrder(b),
  );
}

export function formatTierLevelName(name?: string | null): string {
  if (!name) return '';
  if (TIER_LABELS[name]) return TIER_LABELS[name];
  return name
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function getVariantDisplayLabel(
  variant: {
    tierLevel?: { name?: string | null } | null;
    plan?: { name?: string | null } | null;
  },
  fallbackPlanName?: string,
): string {
  const tier = formatTierLevelName(variant.tierLevel?.name);
  const planName = variant.plan?.name || fallbackPlanName || '';
  if (planName && tier) return `${planName} · ${tier}`;
  return tier || planName || 'Variant';
}

export function formatPlanVariantTargets(
  variants?: Array<{
    tierLevel?: { name?: string | null; sortOrder?: number | null } | null;
    plan?: { name?: string | null } | null;
  }> | null,
  fallbackPlans?: Array<{ name?: string | null }> | null,
): string[] {
  if (variants && variants.length > 0) {
    return sortPlanVariantsByTier(variants).map((variant) =>
      getVariantDisplayLabel(variant),
    );
  }
  if (fallbackPlans && fallbackPlans.length > 0) {
    return fallbackPlans
      .map((plan) => plan.name)
      .filter((name): name is string => Boolean(name));
  }
  return [];
}

export function formatAccessPassTargets(
  accessPasses?: Array<{ name?: string | null }> | null,
): string[] {
  if (!accessPasses || accessPasses.length === 0) return [];
  return accessPasses
    .map((accessPass) => accessPass.name)
    .filter((name): name is string => Boolean(name));
}

export function formatTargetAudienceLabels(
  variants?: Array<{
    tierLevel?: { name?: string | null } | null;
    plan?: { name?: string | null } | null;
  }> | null,
  fallbackPlans?: Array<{ name?: string | null }> | null,
  accessPasses?: Array<{ name?: string | null }> | null,
): string[] {
  return [
    ...formatPlanVariantTargets(variants, fallbackPlans),
    ...formatAccessPassTargets(accessPasses).map(
      (name) => `Access Pass · ${name}`,
    ),
  ];
}

export function getActivePlanVariants(plan: AdminPlan): AdminPlanVariant[] {
  return sortPlanVariantsByTier(
    (plan.variants || []).filter((variant) => variant.isActive !== false),
  );
}

export function derivePlanIdsFromVariantIds(
  plans: AdminPlan[],
  variantIds: string[],
): string[] {
  const selected = new Set(variantIds);
  const planIds = new Set<string>();

  for (const plan of plans) {
    for (const variant of plan.variants || []) {
      if (selected.has(variant.id)) {
        planIds.add(variant.planId || plan.id);
        break;
      }
    }
  }

  return Array.from(planIds);
}

export function resolveVariantIdsFromLegacyPlanIds(
  plans: AdminPlan[],
  planIds?: string[] | null,
): string[] {
  if (!planIds || planIds.length === 0) return [];
  const planIdSet = new Set(planIds);
  const variantIds: string[] = [];

  for (const plan of plans) {
    if (!planIdSet.has(plan.id)) continue;
    for (const variant of plan.variants || []) {
      variantIds.push(variant.id);
    }
  }

  return variantIds;
}
