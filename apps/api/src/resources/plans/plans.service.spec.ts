import { PlansService } from "./plans.service";
import { PlanPrice } from "./entities/plan-price.entity";
import { PlanVariant } from "./entities/plan-variant.entity";
import { PlanTierLevelEnum } from "./entities/plan-tier-level.entity";

describe("PlansService.update", () => {
  it("creates missing variants and their prices for plans that only have some tiers", async () => {
    const standardVariant = {
      id: "variant-standard",
      planId: "plan-1",
      tierLevelId: "tier-standard",
      tierLevel: { id: "tier-standard", name: PlanTierLevelEnum.STANDARD },
      features: ["Existing feature"],
      configuration: { quotas: {}, featureFlags: {} },
      prices: [{ id: "price-standard", amount: 29, isActive: true }],
    };

    const plan = {
      id: "plan-1",
      name: "Legacy Plan",
      slug: "legacy-plan",
      description: null,
      isActive: true,
      variants: [standardVariant],
    };

    let createdCount = 0;
    const manager = {
      findOne: jest.fn(async () => plan),
      find: jest.fn(async () => [
        { id: "tier-standard", name: PlanTierLevelEnum.STANDARD },
        { id: "tier-pro", name: PlanTierLevelEnum.PRO },
        { id: "tier-plus", name: PlanTierLevelEnum.PRO_PLUS },
      ]),
      create: jest.fn((_entity: unknown, values: Record<string, unknown>) => ({
        ...values,
      })),
      save: jest.fn(async (entity: Record<string, unknown>) => ({
        id: entity.id ?? `created-${++createdCount}`,
        ...entity,
      })),
      update: jest.fn(async () => undefined),
      query: jest.fn(async () => undefined),
    };

    const transaction = jest.fn(
      async (callback: (m: typeof manager) => Promise<void>) =>
        callback(manager),
    );

    const service = new PlansService(
      { findOne: jest.fn(async () => plan) } as any,
      { find: jest.fn() } as any,
      { save: jest.fn() } as any,
      { save: jest.fn() } as any,
      {} as any,
      { transaction } as any,
    );

    const result = await service.update("plan-1", {
      variants: [
        {
          tier: PlanTierLevelEnum.STANDARD,
          price: 29,
          features: ["Existing feature"],
          configuration: { quotas: {}, featureFlags: {} },
        },
        {
          tier: PlanTierLevelEnum.PRO,
          price: 49.99,
          features: ["Pro feature"],
          configuration: {
            quotas: { maxActiveCampaigns: 10 },
            featureFlags: { canEditAdminTemplates: true },
          },
        },
        {
          tier: PlanTierLevelEnum.PRO_PLUS,
          price: 89.99,
          features: ["Pro+ feature"],
          configuration: {
            quotas: { maxActiveCampaigns: -1 },
            featureFlags: { hasAccessToAdvancedAnalytics: true },
          },
        },
      ],
    });

    expect(transaction).toHaveBeenCalledTimes(1);

    const createdVariants = manager.create.mock.calls
      .filter(([entity]) => entity === PlanVariant)
      .map(([, values]) => values as Record<string, any>);
    expect(createdVariants).toHaveLength(2);
    expect(createdVariants.map((v) => v.tierLevelId)).toEqual([
      "tier-pro",
      "tier-plus",
    ]);
    expect(createdVariants[0]).toMatchObject({
      planId: "plan-1",
      features: ["Pro feature"],
      configuration: {
        quotas: { maxActiveCampaigns: 10 },
        featureFlags: { canEditAdminTemplates: true },
      },
      isActive: true,
    });

    const createdPrices = manager.create.mock.calls
      .filter(([entity]) => entity === PlanPrice)
      .map(([, values]) => values as Record<string, any>);
    expect(createdPrices.map((p) => p.amount)).toEqual([49.99, 89.99]);
    expect(createdPrices.every((p) => p.currency === "GBP" && p.isActive)).toBe(
      true,
    );

    expect(result.variants).toHaveLength(3);
  });
});
