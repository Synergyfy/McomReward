import { PlanTierLevelEnum } from "../entities/plan-tier-level.entity";
import { getPlanStandardPrice, sortPlansByMode } from "./plan-order.util";

const makePlan = (overrides: Record<string, any> = {}) =>
  ({
    id: overrides.id ?? "plan",
    name: overrides.name ?? "Plan",
    sortOrder: overrides.sortOrder ?? 0,
    created_at: overrides.created_at ?? new Date("2026-01-01T00:00:00Z"),
    updated_at: overrides.updated_at ?? new Date("2026-01-01T00:00:00Z"),
    variants: overrides.variants ?? [
      {
        tierLevel: { name: PlanTierLevelEnum.STANDARD },
        prices: [{ amount: overrides.standardPrice ?? 29.99, isActive: true }],
      },
    ],
  }) as any;

describe("plan display ordering", () => {
  const low = makePlan({
    id: "low",
    name: "Low",
    sortOrder: 3,
    standardPrice: 10,
    created_at: new Date("2026-01-03T00:00:00Z"),
    updated_at: new Date("2026-01-01T00:00:00Z"),
  });
  const mid = makePlan({
    id: "mid",
    name: "Mid",
    sortOrder: 2,
    standardPrice: 50,
    created_at: new Date("2026-01-01T00:00:00Z"),
    updated_at: new Date("2026-01-03T00:00:00Z"),
  });
  const high = makePlan({
    id: "high",
    name: "High",
    sortOrder: 1,
    standardPrice: 20,
    created_at: new Date("2026-01-02T00:00:00Z"),
    updated_at: new Date("2026-01-02T00:00:00Z"),
  });

  it("uses the Standard variant's active price", () => {
    const plan = makePlan({
      variants: [
        {
          tierLevel: { name: PlanTierLevelEnum.PRO },
          prices: [{ amount: 999, isActive: true }],
        },
        {
          tierLevel: { name: PlanTierLevelEnum.STANDARD },
          prices: [
            { amount: 12, isActive: false },
            { amount: 34, isActive: true },
          ],
        },
      ],
    });

    expect(getPlanStandardPrice(plan)).toBe(34);
  });

  it("sorts by Standard price ascending", () => {
    expect(
      sortPlansByMode([mid, high, low], "price_asc").map((plan) => plan.id),
    ).toEqual(["low", "high", "mid"]);
  });

  it("sorts by created date newest first", () => {
    expect(
      sortPlansByMode([mid, high, low], "created_at").map((plan) => plan.id),
    ).toEqual(["low", "high", "mid"]);
  });

  it("sorts by updated date most recently updated first", () => {
    expect(
      sortPlansByMode([mid, high, low], "updated_at").map((plan) => plan.id),
    ).toEqual(["mid", "high", "low"]);
  });

  it("uses saved sortOrder for custom ordering", () => {
    expect(
      sortPlansByMode([low, mid, high], "custom").map((plan) => plan.id),
    ).toEqual(["high", "mid", "low"]);
  });
});
