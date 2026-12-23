import { Plan } from "../entities/plan.entity";
import { PlanTierLevelEnum } from "../entities/plan-tier-level.entity";
import type { PlanOrderMode } from "../dto/plan-order.dto";

export const PLAN_ORDER_SETTING_KEY = "plans_order_mode";

function toTime(value?: Date | string | null): number {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}

export function getPlanStandardPrice(plan: Plan): number {
  const standardVariant = (plan.variants || []).find(
    (variant) => variant.tierLevel?.name === PlanTierLevelEnum.STANDARD,
  );
  const activePrice =
    standardVariant?.prices?.find((price) => price.isActive) ||
    standardVariant?.prices?.[0];
  return Number(activePrice?.amount ?? 0) || 0;
}

/**
 * Applies the admin-selected display order to plans before they are returned
 * from any MCOM Rewards endpoint.
 */
export function sortPlansByMode(plans: Plan[], mode: PlanOrderMode): Plan[] {
  const list = [...(plans || [])];

  if (mode === "price_asc") {
    return list.sort(
      (a, b) =>
        getPlanStandardPrice(a) - getPlanStandardPrice(b) ||
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
        toTime(a.created_at) - toTime(b.created_at),
    );
  }

  if (mode === "created_at") {
    return list.sort(
      (a, b) =>
        toTime(b.created_at) - toTime(a.created_at) ||
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
    );
  }

  if (mode === "updated_at") {
    return list.sort(
      (a, b) =>
        toTime(b.updated_at) - toTime(a.updated_at) ||
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
    );
  }

  // custom: sortOrder is the admin-defined rank. Ties keep created order.
  return list.sort(
    (a, b) =>
      (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
      toTime(a.created_at) - toTime(b.created_at),
  );
}
