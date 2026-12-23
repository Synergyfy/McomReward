import { BadRequestException } from "@nestjs/common";
import { PlansService } from "./plans.service";
import { PLAN_ORDER_SETTING_KEY } from "./utils/plan-order.util";

const makePlan = (
  id: string,
  sortOrder: number,
  created_at: string,
  standardPrice: number,
) =>
  ({
    id,
    name: id,
    slug: id,
    sortOrder,
    created_at: new Date(created_at),
    updated_at: new Date(created_at),
    variants: [
      {
        id: `${id}-pro`,
        tierLevel: { name: "PRO" },
        prices: [{ amount: standardPrice + 10, isActive: true }],
      },
      {
        id: `${id}-std`,
        tierLevel: { name: "STANDARD" },
        prices: [{ amount: standardPrice, isActive: true }],
      },
    ],
  }) as any;

describe("PlansService display order", () => {
  const plans = [
    makePlan("plan-b", 1, "2026-01-02T00:00:00Z", 50),
    makePlan("plan-a", 2, "2026-01-01T00:00:00Z", 20),
    makePlan("plan-c", 0, "2026-01-03T00:00:00Z", 10),
  ];

  const createService = (orderMode: string | null = null) => {
    const query = jest.fn(async () => undefined);
    const planRepository = {
      find: jest.fn(async () => plans),
      save: jest.fn(async (rows: any[]) => rows),
      createQueryBuilder: jest.fn(),
    };
    const settingsService = {
      get: jest.fn(async () => orderMode),
      set: jest.fn(async () => undefined),
    };
    const dataSource = {
      transaction: jest.fn(
        async (callback: (manager: { query: typeof query }) => Promise<void>) =>
          callback({ query }),
      ),
    };
    const service = new PlansService(
      planRepository as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      dataSource as any,
      settingsService as any,
    );
    return { service, planRepository, settingsService, query };
  };

  it("defaults to custom order", async () => {
    const { service } = createService(null);
    expect(await service.getOrderMode()).toBe("custom");
    const result = await service.findAll();
    expect(result.map((plan) => plan.id)).toEqual([
      "plan-c",
      "plan-b",
      "plan-a",
    ]);
  });

  it("applies the persisted mode in findAll", async () => {
    const { service, settingsService } = createService("price_asc");
    const result = await service.findAll();
    expect(settingsService.get).toHaveBeenCalledWith(PLAN_ORDER_SETTING_KEY);
    expect(result.map((plan) => plan.id)).toEqual([
      "plan-c",
      "plan-a",
      "plan-b",
    ]);
  });

  it("applies persisted mode in findAllAdmin and sorts variants canonically", async () => {
    const { service } = createService("created_at");
    const result = await service.findAllAdmin();
    expect(result.map((plan) => plan.id)).toEqual([
      "plan-c",
      "plan-b",
      "plan-a",
    ]);
    expect(
      result[0].variants.map((variant) => variant.tierLevel?.name),
    ).toEqual(["STANDARD", "PRO"]);
  });

  it("persists the selected order mode", async () => {
    const { service, settingsService } = createService(null);
    await expect(service.setOrderMode("updated_at")).resolves.toBe(
      "updated_at",
    );
    expect(settingsService.set).toHaveBeenCalledWith(
      expect.objectContaining({
        key: PLAN_ORDER_SETTING_KEY,
        value: "updated_at",
      }),
    );
    await expect(service.setOrderMode("invalid" as any)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("saves custom plan order and switches mode to custom", async () => {
    const { service, query, settingsService } = createService("price_asc");
    await service.reorder(["plan-a", "plan-c", "plan-b"]);

    expect(query).toHaveBeenNthCalledWith(
      1,
      `UPDATE "plans" SET "sort_order" = $1 WHERE "id" = $2`,
      [0, "plan-a"],
    );
    expect(query).toHaveBeenNthCalledWith(
      2,
      `UPDATE "plans" SET "sort_order" = $1 WHERE "id" = $2`,
      [1, "plan-c"],
    );
    expect(query).toHaveBeenNthCalledWith(
      3,
      `UPDATE "plans" SET "sort_order" = $1 WHERE "id" = $2`,
      [2, "plan-b"],
    );
    expect(settingsService.set).toHaveBeenCalledWith(
      expect.objectContaining({
        key: PLAN_ORDER_SETTING_KEY,
        value: "custom",
      }),
    );
  });
});
