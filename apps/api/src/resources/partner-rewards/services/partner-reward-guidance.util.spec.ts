import {
  buildPartnerRewardGuide,
  PartnerRewardGuidanceInput,
} from "./partner-reward-guidance.util";

const NOW = new Date("2026-12-22T09:00:00.000Z");
const DEEP_LINK = "https://mall.example/listings/biz-1?reward=MCOM-123";

const reward = (
  overrides: Partial<PartnerRewardGuidanceInput> = {},
): PartnerRewardGuidanceInput => ({
  rewardTitle: "Free Coffee",
  rewardType: "Voucher",
  status: "ISSUED",
  fulfilmentProvider: "MALL",
  fulfilmentKind: "MALL_VOUCHER",
  fulfilmentStatus: "DELIVERED",
  code: "MCOM-123",
  fulfilmentCode: "MCOM-123",
  expiresAt: "2026-12-31T00:00:00.000Z",
  metadata: {
    fulfilment: { businessId: "biz-1", businessName: "Acme" },
  },
  recipient: { userType: "Participant" },
  ...overrides,
});

const build = (
  overrides: Partial<PartnerRewardGuidanceInput> = {},
  deepLink: string | null = DEEP_LINK,
) => buildPartnerRewardGuide(reward(overrides), { deepLink, now: NOW });

describe("buildPartnerRewardGuide", () => {
  describe("Mall instruments", () => {
    it("explains how to use a Mall voucher with a code and storefront link", () => {
      const guide = build();

      expect(guide.state).toBe("available");
      expect(guide.stateLabel).toBe("Ready to use");
      expect(guide.kindLabel).toBe("MCOM Mall voucher");
      expect(guide.headline).toBe("How to use your MCOM Mall voucher");
      expect(guide.body).toContain("MCOM Mall checkout");
      expect(guide.code).toBe("MCOM-123");
      expect(guide.codeLabel).toBe("Voucher code");
      expect(guide.steps).toEqual([
        "Copy the code above.",
        "Open Acme's MCOM Mall storefront using the button below.",
        "Add the item or items you want to buy to your basket.",
        "Enter the voucher code at checkout to apply your reward.",
      ]);
      expect(guide.links).toEqual([
        { label: "Open MCOM Mall storefront", url: DEEP_LINK },
      ]);
      expect(guide.note).toContain("Use before 31 Dec 2026.");
      expect(guide.note).toContain("Provided by Acme.");
    });

    it("uses the marketplace link label when the reward is not business-bound", () => {
      const guide = build(
        {
          metadata: { fulfilment: {} },
          rewardType: "gift card",
          fulfilmentKind: "MALL_GIFT_CARD",
        },
        "https://mall.example/marketplace?reward=MCOM-123",
      );

      expect(guide.kindLabel).toBe("MCOM Mall gift card");
      expect(guide.codeLabel).toBe("Gift card code");
      expect(guide.links).toEqual([
        {
          label: "Open MCOM Mall",
          url: "https://mall.example/marketplace?reward=MCOM-123",
        },
      ]);
      expect(guide.steps[1]).toContain(
        "Open MCOM Mall using the button below.",
      );
    });

    it("handles a Mall coupon", () => {
      const guide = build({
        rewardType: "coupon",
        fulfilmentKind: "MALL_COUPON",
        code: "COUP-1",
        fulfilmentCode: "COUP-1",
      });

      expect(guide.kindLabel).toBe("MCOM Mall coupon");
      expect(guide.codeLabel).toBe("Coupon code");
      expect(guide.code).toBe("COUP-1");
    });

    it("does not instruct copying a code that isn't present", () => {
      const guide = build({ code: null, fulfilmentCode: null });

      expect(guide.code).toBeNull();
      expect(guide.steps.some((step) => step.includes("Copy"))).toBe(false);
      expect(guide.note).toContain("code isn't available yet");
    });
  });

  describe("Mall discount", () => {
    const discountBase = {
      rewardType: "MallDiscount",
      fulfilmentProvider: "MALL",
      fulfilmentKind: "MALL_DISCOUNT",
      fulfilmentStatus: "NOT_REQUIRED",
      code: null,
      fulfilmentCode: null,
    };

    it("explains an automatic whole-business discount with limits", () => {
      const guide = build({
        ...discountBase,
        metadata: {
          mallTargets: {
            scope: "ALL",
            discountType: "percentage",
            discountValue: 10,
            minSpend: 20,
            maxDiscount: 15,
          },
          fulfilment: { businessId: "biz-1", businessName: "Acme" },
        },
      });

      expect(guide.state).toBe("available");
      expect(guide.kindLabel).toBe("MCOM Mall discount");
      expect(guide.code).toBeNull();
      expect(guide.codeLabel).toBeNull();
      expect(guide.body).toContain("Get 10% off at MCOM Mall checkout.");
      expect(guide.body).toContain("No code is needed");
      expect(guide.steps).toEqual([
        "Open Acme's MCOM Mall storefront using the button below.",
        "Add eligible items to your basket.",
        "Go to checkout — the discount is applied automatically.",
      ]);
      expect(guide.links).toEqual([
        { label: "Open MCOM Mall storefront", url: DEEP_LINK },
      ]);
      expect(guide.note).toContain("Minimum spend £20.00.");
      expect(guide.note).toContain("Maximum discount £15.00.");
      expect(guide.note).toContain("Use before 31 Dec 2026.");
      expect(guide.note).toContain("Provided by Acme.");
    });

    it("explains a fixed discount limited to selected items", () => {
      const guide = build({
        ...discountBase,
        metadata: {
          mallTargets: {
            scope: "SPECIFIC",
            discountType: "fixed",
            discountValue: 5,
            productIds: ["prod-1", "prod-2"],
            serviceIds: ["svc-1"],
            businessId: "biz-1",
          },
        },
      });

      expect(guide.body).toContain("Get £5.00 off at MCOM Mall checkout.");
      expect(guide.steps[1]).toBe(
        "Add the selected eligible items to your basket.",
      );
      expect(guide.note).toContain("Applies only to selected items (3).");
      expect(guide.links[0]).toEqual({
        label: "Open MCOM Mall storefront",
        url: DEEP_LINK,
      });
    });

    it("falls back to generic wording when mall targeting is missing", () => {
      const guide = build(
        {
          ...discountBase,
          metadata: {},
        },
        null,
      );

      expect(guide.body).toContain(
        "This discount is applied automatically at MCOM Mall checkout.",
      );
      expect(guide.steps[0]).toBe("Open MCOM Mall.");
      expect(guide.links).toEqual([]);
      expect(guide.note).toBe("Use before 31 Dec 2026.");
    });
  });

  describe("MCOM Central rewards", () => {
    it("explains an already-activated business membership", () => {
      const guide = build(
        {
          fulfilmentProvider: "CENTRAL",
          fulfilmentKind: "CENTRAL_MEMBERSHIP",
          code: null,
          fulfilmentCode: null,
          recipient: { userType: "Business" },
          metadata: {},
        },
        "https://central.example/dashboard/membership",
      );

      expect(guide.kindLabel).toBe("MCOM membership");
      expect(guide.headline).toBe("How to use your MCOM membership");
      expect(guide.body).toContain("business's MCOM membership");
      expect(guide.code).toBeNull();
      expect(guide.links).toEqual([
        {
          label: "Open MCOM Central",
          url: "https://central.example/dashboard/membership",
        },
      ]);
      expect(guide.steps).toContain(
        "Your membership is already active — no code is needed.",
      );
      expect(guide.note).toBe("Active until 31 Dec 2026.");
    });

    it("explains an access pass code", () => {
      const guide = build(
        {
          fulfilmentProvider: "CENTRAL",
          fulfilmentKind: "CENTRAL_ACCESS_PASS",
          code: "ACCESS-1",
          fulfilmentCode: "ACCESS-1",
          metadata: {},
        },
        "https://central.example/dashboard/access",
      );

      expect(guide.kindLabel).toBe("MCOM access pass");
      expect(guide.code).toBe("ACCESS-1");
      expect(guide.codeLabel).toBe("Access pass code");
      expect(guide.steps[0]).toBe("Copy the access pass code above.");
      expect(guide.links[0].label).toBe("Open MCOM Central");
      expect(guide.note).toBe("Use before 31 Dec 2026.");
    });

    it("explains a Central coupon and that it is not valid on Mall", () => {
      const guide = build(
        {
          fulfilmentProvider: "CENTRAL",
          fulfilmentKind: "CENTRAL_COUPON",
          code: "CENTRAL-10",
          fulfilmentCode: "CENTRAL-10",
          metadata: {},
        },
        "https://central.example/dashboard/membership",
      );

      expect(guide.kindLabel).toBe("MCOM Central coupon");
      expect(guide.body).toContain("not valid on MCOM Mall products");
      expect(guide.code).toBe("CENTRAL-10");
      expect(guide.codeLabel).toBe("Coupon code");
      expect(guide.note).toContain("Not valid on MCOM Mall products.");
    });
  });

  describe("other reward kinds", () => {
    it("explains point rewards already credited", () => {
      const guide = build({
        rewardType: "point offer",
        fulfilmentProvider: null,
        fulfilmentKind: null,
        fulfilmentStatus: "NOT_REQUIRED",
        code: null,
        fulfilmentCode: null,
        pointsAwarded: 250,
        metadata: {},
      });

      expect(guide.kindLabel).toBe("MCOM Rewards points");
      expect(guide.body).toContain("250 points");
      expect(guide.code).toBeNull();
      expect(guide.links).toEqual([]);
      expect(guide.steps[0]).toContain("no code is needed");
    });

    it("explains physical rewards", () => {
      const guide = build({
        rewardType: "physical product",
        fulfilmentProvider: null,
        fulfilmentKind: null,
        fulfilmentStatus: "NOT_REQUIRED",
        code: null,
        fulfilmentCode: null,
        metadata: {},
      });

      expect(guide.kindLabel).toBe("Physical reward");
      expect(guide.body).toContain("physical reward");
      expect(guide.steps).toContain(
        "The issuer will contact you to arrange delivery or collection.",
      );
    });

    it("treats internal NONE rewards as generic even if kind defaults to MALL_DISCOUNT", () => {
      const guide = build({
        fulfilmentProvider: "NONE",
        fulfilmentKind: "MALL_DISCOUNT",
        fulfilmentStatus: "NOT_REQUIRED",
        code: "MCOM-999",
        fulfilmentCode: "MCOM-999",
        metadata: {},
      });

      expect(guide.kindLabel).toBe("Partner reward");
      expect(guide.headline).toBe("How to use your reward");
      expect(guide.body).toContain("Use the code below");
      expect(guide.code).toBe("MCOM-999");
      expect(guide.codeLabel).toBe("Redemption code");
    });

    it("supports legacy rewards with a code and deep link", () => {
      const guide = build(
        {
          fulfilmentProvider: null,
          fulfilmentKind: null,
          fulfilmentStatus: null,
          code: "LEGACY-1",
          fulfilmentCode: null,
          metadata: {},
        },
        "https://partner.example/redeem/LEGACY-1",
      );

      expect(guide.code).toBe("LEGACY-1");
      expect(guide.links).toEqual([
        {
          label: "Open reward",
          url: "https://partner.example/redeem/LEGACY-1",
        },
      ]);
      expect(guide.steps).toEqual([
        "Copy the code above.",
        "Open the reward using the button below.",
        "Show or enter the code when prompted.",
      ]);
    });

    it("ignores unsafe non-http deep links", () => {
      const guide = build({}, "javascript:alert(1)");

      expect(guide.links).toEqual([]);
      expect(guide.steps[1]).toContain("Open Acme's MCOM Mall storefront.");
    });
  });

  describe("reward states", () => {
    it("hides codes and actions when expired by status", () => {
      const guide = build({ status: "EXPIRED" });

      expect(guide.state).toBe("expired");
      expect(guide.stateLabel).toBe("Expired");
      expect(guide.code).toBeNull();
      expect(guide.links).toEqual([]);
      expect(guide.body).toContain("expired on 31 Dec 2026");
    });

    it("treats an issued reward past its expiry date as expired", () => {
      const guide = build({
        expiresAt: "2026-12-21T23:59:59.000Z",
      });

      expect(guide.state).toBe("expired");
      expect(guide.code).toBeNull();
      expect(guide.links).toEqual([]);
    });

    it("explains redeemed rewards", () => {
      const guide = build({
        status: "REDEEMED",
        redeemedAt: "2026-12-20T10:00:00.000Z",
      });

      expect(guide.state).toBe("redeemed");
      expect(guide.stateLabel).toBe("Used");
      expect(guide.code).toBeNull();
      expect(guide.links).toEqual([]);
      expect(guide.body).toContain("used on 20 Dec 2026");
    });

    it("explains revoked rewards", () => {
      const guide = build({ status: "REVOKED" });

      expect(guide.state).toBe("revoked");
      expect(guide.code).toBeNull();
      expect(guide.links).toEqual([]);
    });

    it("explains failed delivery and hides the code", () => {
      const guide = build({
        status: "FAILED",
        fulfilmentError: "Provider unavailable",
      });

      expect(guide.state).toBe("failed");
      expect(guide.stateLabel).toBe("Delivery failed");
      expect(guide.body).toContain("Provider unavailable");
      expect(guide.code).toBeNull();
      expect(guide.links).toEqual([]);
    });

    it("treats a failed fulfilment status as failed even when status is ISSUED", () => {
      const guide = build({ fulfilmentStatus: "FAILED" });

      expect(guide.state).toBe("failed");
      expect(guide.code).toBeNull();
    });

    it("treats a pending status as processing", () => {
      const guide = build({
        status: "PENDING",
        fulfilmentStatus: null,
        code: null,
        fulfilmentCode: null,
      });

      expect(guide.state).toBe("processing");
      expect(guide.kindLabel).toBe("MCOM Mall voucher");
      expect(guide.code).toBeNull();
    });

    it("explains pending delivery", () => {
      const guide = build({
        fulfilmentStatus: "PENDING",
        code: null,
        fulfilmentCode: null,
      });

      expect(guide.state).toBe("processing");
      expect(guide.headline).toBe("We're preparing your reward");
      expect(guide.body).toContain("delivering this reward");
      expect(guide.code).toBeNull();
      expect(guide.links).toEqual([]);
    });

    it("explains PENDING_IDENTITY with an account-linking step", () => {
      const guide = build({
        fulfilmentStatus: "PENDING_IDENTITY",
        code: null,
        fulfilmentCode: null,
      });

      expect(guide.state).toBe("processing");
      expect(guide.headline).toBe("We need to link your MCOM account");
      expect(guide.steps.join(" ")).toContain("MCOM account");
      expect(guide.note).toBe(
        "Once linked, MCOM Rewards will deliver the reward automatically.",
      );
    });

    it("explains PENDING_CONFLICT", () => {
      const guide = build({
        fulfilmentStatus: "PENDING_CONFLICT",
        code: null,
        fulfilmentCode: null,
      });

      expect(guide.state).toBe("processing");
      expect(guide.headline).toBe("Your reward is on hold");
      expect(guide.code).toBeNull();
    });

    it("explains reserved rewards and hides the code", () => {
      const guide = build({ status: "RESERVED" });

      expect(guide.state).toBe("reserved");
      expect(guide.stateLabel).toBe("Reserved");
      expect(guide.code).toBeNull();
      expect(guide.links).toEqual([]);
      expect(guide.body).toContain("reserved");
    });
  });
});
