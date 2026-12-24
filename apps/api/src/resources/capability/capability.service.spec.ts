import { ForbiddenException } from "@nestjs/common";
import { CapabilityService, ActionType } from "./capability.service";

type CreateOptions = {
  subscriptions?: any[];
  accessPass?: any | null;
  pointTotals?: string[];
  stampTotals?: string[];
  pointPackages?: any[];
  stampPackages?: any[];
};

function createService(options: CreateOptions = {}) {
  const planSubscriptionService = {
    findActiveSubscriptions: jest
      .fn()
      .mockResolvedValue(options.subscriptions ?? []),
  };
  const campaignService = {
    countActiveCampaigns: jest.fn().mockResolvedValue(0),
    countRewards: jest.fn().mockResolvedValue(0),
  };
  const pointTotals = [...(options.pointTotals ?? [])];
  const stampTotals = [...(options.stampTotals ?? [])];
  let queryIndex = 0;
  const pointHistoryRepository = {
    createQueryBuilder: jest.fn((_entity: unknown, _alias: string) => {
      const totals = stampTotals.length > 0 ? stampTotals : pointTotals;
      const total =
        totals.length > 0 ? totals[queryIndex % totals.length] : "0";
      queryIndex += 1;
      const builder = {
        select: jest.fn(),
        where: jest.fn(),
        andWhere: jest.fn(),
        getRawOne: jest.fn().mockResolvedValue({ total }),
      };
      builder.select.mockReturnValue(builder);
      builder.where.mockReturnValue(builder);
      builder.andWhere.mockReturnValue(builder);
      return builder;
    }),
  };
  const businessPointPackageRepository = {
    find: jest.fn().mockResolvedValue(options.pointPackages ?? []),
  };
  const businessStampPackageRepository = {
    find: jest.fn().mockResolvedValue(options.stampPackages ?? []),
  };
  const businessService = {
    findById: jest.fn().mockResolvedValue({ isSuperBusiness: false }),
  };
  const accessPassService = {
    findActiveForBusiness: jest
      .fn()
      .mockResolvedValue(options.accessPass ?? null),
  };

  const service = new CapabilityService(
    planSubscriptionService as any,
    campaignService as any,
    pointHistoryRepository as any,
    { count: jest.fn() } as any,
    businessPointPackageRepository as any,
    businessStampPackageRepository as any,
    businessService as any,
    accessPassService as any,
  );

  return { service, pointHistoryRepository };
}

const planWithConfig = (configuration: any) => ({
  plan_type: "monthly",
  planVariant: { configuration },
});

describe("CapabilityService access pass entitlements", () => {
  it("denies when neither a plan nor an access pass is active", async () => {
    const { service } = createService();
    await expect(
      service.checkPermission("business-1", ActionType.ACCESS_ANALYTICS),
    ).rejects.toThrow("Active plan subscription required.");
  });

  it("enforces feature flags from an access pass when there is no plan", async () => {
    const { service } = createService({
      accessPass: {
        configuration: {
          featureFlags: { hasAccessToAdvancedAnalytics: false },
        },
      },
    });

    await expect(
      service.checkPermission("business-1", ActionType.ACCESS_ANALYTICS),
    ).rejects.toThrow(ForbiddenException);
  });

  it("lets access pass values fill gaps in the plan configuration", async () => {
    const { service } = createService({
      subscriptions: [
        planWithConfig({
          quotas: { maxActiveCampaigns: 5 },
          featureFlags: {},
        }),
      ],
      accessPass: {
        configuration: {
          featureFlags: { hasAccessToAdvancedAnalytics: false },
        },
      },
    });

    // The plan does not define hasAccessToAdvancedAnalytics, so the pass value applies.
    await expect(
      service.checkPermission("business-1", ActionType.ACCESS_ANALYTICS),
    ).rejects.toThrow(ForbiddenException);
  });

  it("lets explicit plan values win over access pass values", async () => {
    const { service } = createService({
      subscriptions: [
        planWithConfig({
          quotas: { maxActiveCampaigns: 5 },
          featureFlags: { hasAccessToAdvancedAnalytics: true },
        }),
      ],
      accessPass: {
        configuration: {
          featureFlags: { hasAccessToAdvancedAnalytics: false },
        },
      },
    });

    await expect(
      service.checkPermission("business-1", ActionType.ACCESS_ANALYTICS),
    ).resolves.toBeUndefined();
  });
});

describe("CapabilityService reward quotas", () => {
  it("treats -1 as unlimited when checking the reward count", () => {
    const { service } = createService();
    const config: any = { quotas: { maxRewardsPerCampaign: -1 } };

    expect(() =>
      (service as any).checkRewardCountLimit(50, config),
    ).not.toThrow();
  });

  it("still enforces a finite reward count limit", () => {
    const { service } = createService();
    const config: any = { quotas: { maxRewardsPerCampaign: 2 } };

    expect(() => (service as any).checkRewardCountLimit(3, config)).toThrow(
      ForbiddenException,
    );
  });

  it("treats -1 as unlimited when checking existing rewards", async () => {
    const { service } = createService();
    const config: any = { quotas: { maxRewardsPerCampaign: -1 } };

    await expect(
      (service as any).checkRewardLimit("campaign-1", config),
    ).resolves.toBeUndefined();
  });
});

describe("CapabilityService monthly allowance with add-on packages", () => {
  it("allows awarding points from purchased point packages after allowance is used", async () => {
    const { service } = createService({
      pointTotals: ["1000"],
      pointPackages: [
        { remaining_points: 300, status: "ACTIVE" },
        { remaining_points: 200, status: "ACTIVE" },
      ],
    });
    const config: any = { quotas: { monthlyPointsAllowance: 1000 } };

    await expect(
      (service as any).checkMonthlyPointsAllowance("business-1", config, 500),
    ).resolves.toBeUndefined();
    await expect(
      (service as any).checkMonthlyPointsAllowance("business-1", config, 501),
    ).rejects.toThrow(ForbiddenException);
  });

  it("rejects points when both monthly allowance and add-ons are exhausted", async () => {
    const { service } = createService({
      pointTotals: ["1000"],
      pointPackages: [],
    });
    const config: any = { quotas: { monthlyPointsAllowance: 1000 } };

    await expect(
      (service as any).checkMonthlyPointsAllowance("business-1", config, 1),
    ).rejects.toThrow(ForbiddenException);
  });

  it("counts stamp package balance and already-spent package stamps", async () => {
    const { service } = createService({
      // allowance 100, 105 awarded total, 10 covered by packages => 95 used
      // 5 plan stamps + 50 package stamps = 55 available
      stampTotals: ["105", "10"],
      stampPackages: [{ remaining_stamps: 50, status: "ACTIVE" }],
    });
    const config: any = { quotas: { monthlyStampsAllowance: 100 } };

    await expect(
      (service as any).checkMonthlyStampsAllowance("business-1", config, 55),
    ).resolves.toBeUndefined();
    await expect(
      (service as any).checkMonthlyStampsAllowance("business-1", config, 56),
    ).rejects.toThrow(ForbiddenException);
  });
});
