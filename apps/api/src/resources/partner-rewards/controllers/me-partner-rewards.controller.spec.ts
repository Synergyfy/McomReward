import { MePartnerRewardsController } from "./me-partner-rewards.controller";

describe("MePartnerRewardsController", () => {
  let issuanceService: any;
  let fulfilment: any;
  let controller: MePartnerRewardsController;

  beforeEach(() => {
    issuanceService = {
      listForUser: jest.fn(),
      getMallTargetDetailsForUser: jest.fn(),
      claimForUser: jest.fn(),
    };
    fulfilment = {
      getDeepLink: jest.fn(),
    };
    controller = new MePartnerRewardsController(issuanceService, fulfilment);
  });

  it("adds a per-reward guide and deep link to each listed reward", async () => {
    fulfilment.getDeepLink.mockReturnValue(
      "https://mall.example/listings/biz-1",
    );
    issuanceService.listForUser.mockResolvedValue({
      data: [
        {
          id: "issuance-1",
          rewardTitle: "Free Coffee",
          status: "ISSUED",
          fulfilmentProvider: "MALL",
          fulfilmentKind: "MALL_VOUCHER",
          fulfilmentStatus: "DELIVERED",
          code: "MCOM-123",
          fulfilmentCode: "MCOM-123",
          expiresAt: "2026-12-31T00:00:00.000Z",
          metadata: {},
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });

    const result = await controller.list(
      { id: "user-1", email: "me@example.com" },
      { page: 1, limit: 20 } as any,
    );

    expect(fulfilment.getDeepLink).toHaveBeenCalledWith(
      expect.objectContaining({ id: "issuance-1" }),
    );
    expect(result.data[0].deepLink).toBe("https://mall.example/listings/biz-1");
    expect(result.data[0].howToUse).toMatchObject({
      state: "available",
      kindLabel: "MCOM Mall voucher",
      code: "MCOM-123",
    });
    expect(result.data[0].howToUse.steps.length).toBeGreaterThan(0);
  });

  it("returns a guide without links when there is no deep link", async () => {
    fulfilment.getDeepLink.mockReturnValue(null);
    issuanceService.listForUser.mockResolvedValue({
      data: [
        {
          id: "issuance-2",
          rewardTitle: "Points",
          status: "ISSUED",
          rewardType: "point offer",
          pointsAwarded: 100,
          metadata: {},
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });

    const result = await controller.list(
      { id: "user-1", email: "me@example.com" },
      {} as any,
    );

    expect(result.data[0].deepLink).toBeNull();
    expect(result.data[0].howToUse).toMatchObject({
      state: "available",
      kindLabel: "MCOM Rewards points",
      links: [],
    });
  });

  it("refreshes the guide and hides the code after claiming", async () => {
    fulfilment.getDeepLink.mockReturnValue(null);
    issuanceService.claimForUser.mockResolvedValue({
      id: "issuance-1",
      rewardTitle: "Free Coffee",
      status: "REDEEMED",
      redeemedAt: "2026-12-22T10:00:00.000Z",
      code: "MCOM-123",
      fulfilmentProvider: "MALL",
      fulfilmentKind: "MALL_VOUCHER",
      fulfilmentStatus: "DELIVERED",
      metadata: {},
    });

    const result = await controller.claim(
      { id: "user-1", email: "me@example.com" },
      "issuance-1",
      {} as any,
    );

    expect(result.howToUse).toMatchObject({
      state: "redeemed",
      code: null,
      links: [],
    });
  });
});
