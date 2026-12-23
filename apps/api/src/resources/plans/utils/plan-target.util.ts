import { NotFoundException } from "@nestjs/common";
import { In, Repository } from "typeorm";
import { Plan } from "../entities/plan.entity";
import { PlanVariant } from "../entities/plan-variant.entity";
import { sortPlanVariantsByTier } from "./plan-variant-order.util";

export interface ResolvedPlanTargets {
  plans: Plan[];
  variants: PlanVariant[];
}

/**
 * Resolves admin-selected plan targets to concrete plan variants.
 *
 * - When `variantIds` is provided it wins (the admin explicitly picked
 *   variants). Parent plans are derived from the selected variants so legacy
 *   `plans` consumers keep working.
 * - When only `planIds` is provided (legacy clients), every variant of the
 *   selected plans is targeted.
 */
export async function resolvePlanTargets(
  planRepository: Repository<Plan>,
  variantRepository: Repository<PlanVariant>,
  input: {
    planIds?: string[];
    variantIds?: string[];
    plansNotFoundMessage?: string;
    variantsNotFoundMessage?: string;
  },
): Promise<ResolvedPlanTargets> {
  const {
    planIds,
    variantIds,
    plansNotFoundMessage = "One or more plans not found",
    variantsNotFoundMessage = "One or more plan variants not found",
  } = input;

  if (variantIds !== undefined) {
    const uniqueVariantIds = Array.from(new Set(variantIds));
    if (uniqueVariantIds.length === 0) {
      return { plans: [], variants: [] };
    }

    const variants = await variantRepository.find({
      where: { id: In(uniqueVariantIds) },
      relations: ["plan", "tierLevel"],
    });

    if (variants.length !== uniqueVariantIds.length) {
      throw new NotFoundException(variantsNotFoundMessage);
    }

    const planMap = new Map<string, Plan>();
    for (const variant of variants) {
      const plan = variant.plan;
      if (plan && !planMap.has(plan.id)) {
        planMap.set(plan.id, plan);
      }
    }

    return {
      plans: Array.from(planMap.values()),
      variants: sortPlanVariantsByTier(variants),
    };
  }

  if (planIds !== undefined) {
    const uniquePlanIds = Array.from(new Set(planIds));
    if (uniquePlanIds.length === 0) {
      return { plans: [], variants: [] };
    }

    const plans = await planRepository.find({
      where: { id: In(uniquePlanIds) },
      relations: ["variants"],
    });

    if (plans.length !== uniquePlanIds.length) {
      throw new NotFoundException(plansNotFoundMessage);
    }

    const variants: PlanVariant[] = [];
    for (const plan of plans) {
      for (const variant of plan.variants || []) {
        if (!variant.plan) {
          variant.plan = plan;
        }
        variants.push(variant);
      }
    }

    return { plans, variants: sortPlanVariantsByTier(variants) };
  }

  return { plans: [], variants: [] };
}

/** Returns the most restrictive reward limit across the given variants. */
export function getVariantsMaxRewardsPerCampaign(
  variants: PlanVariant[],
): number | undefined {
  const limits = variants
    .filter((variant) => variant.isActive !== false)
    .map((variant) => variant.configuration?.quotas?.maxRewardsPerCampaign)
    .filter((limit): limit is number => typeof limit === "number");

  if (limits.length === 0) return undefined;
  const finiteLimits = limits.filter((limit) => limit >= 0);
  if (finiteLimits.length === 0) return -1;
  return Math.min(...finiteLimits);
}
