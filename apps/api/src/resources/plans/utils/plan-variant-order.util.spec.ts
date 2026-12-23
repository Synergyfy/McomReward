import {
  getPlanVariantTierRank,
  sortPlanVariantsByTier,
} from "./plan-variant-order.util";
import { PlanTierLevelEnum } from "../entities/plan-tier-level.entity";

describe("plan variant ordering", () => {
  it("always orders variants Standard, Pro, Pro+", () => {
    const variants = [
      {
        id: "pro-plus",
        tierLevel: { name: PlanTierLevelEnum.PRO_PLUS, sortOrder: 3 },
      },
      { id: "pro", tierLevel: { name: PlanTierLevelEnum.PRO, sortOrder: 2 } },
      {
        id: "standard",
        tierLevel: { name: PlanTierLevelEnum.STANDARD, sortOrder: 1 },
      },
    ];

    expect(
      sortPlanVariantsByTier(variants).map((variant) => variant.id),
    ).toEqual(["standard", "pro", "pro-plus"]);
  });

  it("keeps the canonical tier order even if stored sortOrder values are wrong", () => {
    const variants = [
      { id: "pro-plus", tierLevel: { name: "PRO_PLUS", sortOrder: 1 } },
      { id: "standard", tierLevel: { name: "STANDARD", sortOrder: 9 } },
      { id: "pro", tierLevel: { name: "PRO", sortOrder: 5 } },
    ];

    expect(
      sortPlanVariantsByTier(variants).map((variant) => variant.id),
    ).toEqual(["standard", "pro", "pro-plus"]);
  });

  it("falls back to sortOrder for unknown tier names and handles empty input", () => {
    expect(
      getPlanVariantTierRank({ tierLevel: { name: "CUSTOM", sortOrder: 4 } }),
    ).toBe(4);
    expect(getPlanVariantTierRank({ tierLevel: null })).toBe(99);
    expect(sortPlanVariantsByTier(null)).toEqual([]);
    expect(
      sortPlanVariantsByTier([
        { id: "custom", tierLevel: { name: "CUSTOM", sortOrder: 4 } },
        { id: "unknown", tierLevel: {} },
      ]).map((variant) => variant.id),
    ).toEqual(["custom", "unknown"]);
  });
});
