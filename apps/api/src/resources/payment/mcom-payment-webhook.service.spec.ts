import { McomPaymentWebhookService } from "./mcom-payment-webhook.service";
import { PaymentCheckoutStatus } from "./entities/payment-checkout.entity";

describe("McomPaymentWebhookService", () => {
  let service: McomPaymentWebhookService;
  let checkoutService: any;
  let fulfillmentService: any;

  const checkout = (overrides: Record<string, any> = {}) => ({
    id: "checkout-1",
    businessId: "business-1",
    chargeId: "ch_1",
    amountMinor: "2999",
    status: PaymentCheckoutStatus.PENDING,
    metadata: { payerMcomUserId: "chs-user-1" },
    ...overrides,
  });

  beforeEach(() => {
    checkoutService = {
      findByChargeId: jest.fn(),
      findByReference: jest.fn(),
      resolvePayerMcomUserId: jest.fn().mockResolvedValue("chs-user-1"),
      markPaid: jest.fn().mockResolvedValue(true),
      markFulfilled: jest.fn(),
      markRefunded: jest.fn(),
      recordPartialRefund: jest.fn(),
      markFailed: jest.fn(),
    };
    fulfillmentService = { fulfill: jest.fn().mockResolvedValue(undefined) };
    service = new McomPaymentWebhookService(
      checkoutService,
      fulfillmentService,
    );
  });

  const success = (data: Record<string, unknown> = {}) => ({
    event: "payment.succeeded",
    data: {
      chargeId: "ch_1",
      amountMinor: "2999",
      mcomUserId: "chs-user-1",
      reference: "ref-1",
      ...data,
    },
  });

  it("marks a verified paid charge and fulfils it", async () => {
    const row = checkout();
    checkoutService.findByChargeId.mockResolvedValue(row);

    await service.handle(success());

    expect(checkoutService.markPaid).toHaveBeenCalledWith(
      row,
      expect.objectContaining({ id: "ch_1", amountMinor: "2999" }),
    );
    expect(fulfillmentService.fulfill).toHaveBeenCalledWith(row);
    expect(checkoutService.markFulfilled).toHaveBeenCalledWith(row);
  });

  it("falls back to the checkout reference when the wallet webhook races ahead", async () => {
    const row = checkout({ chargeId: null });
    checkoutService.findByChargeId.mockResolvedValue(null);
    checkoutService.findByReference.mockResolvedValue(row);

    await service.handle(success({ amountMinor: "2999" }));

    expect(checkoutService.findByReference).toHaveBeenCalledWith("ref-1");
    expect(checkoutService.markPaid).toHaveBeenCalled();
    expect(fulfillmentService.fulfill).toHaveBeenCalledWith(row);
  });

  it("does not fulfil when the webhook amount does not match", async () => {
    checkoutService.findByChargeId.mockResolvedValue(checkout());

    await service.handle(success({ amountMinor: "100" }));

    expect(checkoutService.markPaid).not.toHaveBeenCalled();
    expect(fulfillmentService.fulfill).not.toHaveBeenCalled();
  });

  it("does not fulfil when the webhook payer does not match", async () => {
    checkoutService.findByChargeId.mockResolvedValue(checkout());

    await service.handle(success({ mcomUserId: "someone-else" }));

    expect(checkoutService.markPaid).not.toHaveBeenCalled();
    expect(fulfillmentService.fulfill).not.toHaveBeenCalled();
  });

  it("keeps a partial refund paid and records refund metadata", async () => {
    const row = checkout({ status: PaymentCheckoutStatus.PAID });
    checkoutService.findByChargeId.mockResolvedValue(row);

    await service.handle({
      event: "payment.refunded",
      data: {
        chargeId: "ch_1",
        status: "partially_refunded",
        amountMinor: "500",
        chargeAmountMinor: "2999",
        totalRefundedMinor: "500",
        refundId: "rf_1",
      },
    });

    expect(checkoutService.markRefunded).not.toHaveBeenCalled();
    expect(checkoutService.recordPartialRefund).toHaveBeenCalledWith(
      row,
      expect.objectContaining({ totalRefundedMinor: "500" }),
    );
  });

  it("marks the checkout refunded only when the full amount is returned", async () => {
    const row = checkout({ status: PaymentCheckoutStatus.PAID });
    checkoutService.findByChargeId.mockResolvedValue(row);

    await service.handle({
      event: "payment.refunded",
      data: {
        chargeId: "ch_1",
        status: "refunded",
        amountMinor: "2999",
        chargeAmountMinor: "2999",
        totalRefundedMinor: "2999",
      },
    });

    expect(checkoutService.markRefunded).toHaveBeenCalledWith(
      row,
      expect.objectContaining({ status: "refunded" }),
      expect.objectContaining({ totalRefundedMinor: "2999" }),
    );
    expect(checkoutService.recordPartialRefund).not.toHaveBeenCalled();
  });
});
