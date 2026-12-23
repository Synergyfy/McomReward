import { PlanTierLevelEnum } from "../entities/plan-tier-level.entity";

const TIER_ORDER: Record<string, number> = {
  [PlanTierLevelEnum.STANDARD]: 1,
  [PlanTierLevelEnum.PRO]: 2,
  [PlanTierLevelEnum.PRO_PLUS]: 3,
};

interface TieredVariant {
  tierLevel?: {
    name?: string | null;
    sortOrder?: number | null;
  } | null;
}

export function getPlanVariantTierRank(variant?: TieredVariant | null): number {
  const name = variant?.tierLevel?.name?.toUpperCase();
  if (name && TIER_ORDER[name] !== undefined) return TIER_ORDER[name];

  const sortOrder = variant?.tierLevel?.sortOrder;
  if (typeof sortOrder === "number" && Number.isFinite(sortOrder)) {
    return sortOrder;
  }

  return 99;
}

/**
 * Plans always present variants in Standard → Pro → Pro+ order, regardless of
 * database insertion or relation fetch order.
 */
export function sortPlanVariantsByTier<T extends TieredVariant>(
  variants?: T[] | null,
): T[] {
  if (!variants || variants.length === 0) return [];
  return [...variants].sort(
    (a, b) => getPlanVariantTierRank(a) - getPlanVariantTierRank(b),
  );
}
