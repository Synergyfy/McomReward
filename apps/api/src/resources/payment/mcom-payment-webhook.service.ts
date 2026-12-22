import { Injectable, Logger } from "@nestjs/common";
import { PaymentCheckoutService } from "./payment-checkout.service";
import { PaymentFulfillmentService } from "./payment-fulfillment.service";
import {
  McomChargeSplit,
  McomPaymentIntent,
} from "./mcom-payments.service";
import { minorUnitsEqual } from "../../common/utils/money.util";

export interface McomPaymentWebhookPayload {
  event: string;
  platform?: string;
  timestamp?: string;
  data?: {
    chargeId?: string;
    id?: string;
    amountMinor?: string;
    feeMinor?: string;
    netMinor?: string;
    currency?: string;
    method?: string;
    status?: string;
    reference?: string;
    intent?: McomPaymentIntent;
    splits?: McomChargeSplit[];
    mcomUserId?: string;
    externalCustomerId?: string;
    provider?: string;
    providerRef?: string;
    paidAt?: string;
    refundedAt?: string;
    failureReason?: string;
    chargeAmountMinor?: string;
    refundAmountMinor?: string;
    totalRefundedMinor?: string;
    refundedMinor?: string;
    refundId?: string;
    [key: string]: unknown;
  };
}

@Injectable()
export class McomPaymentWebhookService {
  private readonly logger = new Logger(McomPaymentWebhookService.name);

  constructor(
    private readonly checkoutService: PaymentCheckoutService,
    private readonly fulfillmentService: PaymentFulfillmentService,
  ) {}

  async handle(payload: McomPaymentWebhookPayload): Promise<{ ok: boolean }> {
    const event = payload?.event;
    const data = payload?.data || {};
    const chargeId = data.chargeId || data.id;

    if (!event) {
      this.logger.warn("Received MCOM Pay webhook without an event name");
      return { ok: true };
    }

    this.logger.log(
      `MCOM Pay webhook ${event} for charge ${chargeId || "unknown"}`,
    );

    switch (event) {
      case "payment.succeeded":
        await this.handleSucceeded(payload);
        break;
      case "payment.refunded":
        await this.handleRefunded(payload);
        break;
      case "payment.failed":
        await this.handleFailed(payload);
        break;
      default:
        this.logger.log(`Ignoring unhandled MCOM Pay event: ${event}`);
        break;
    }

    return { ok: true };
  }

  private async handleSucceeded(
    payload: McomPaymentWebhookPayload,
  ): Promise<void> {
    const data = payload.data || {};
    const chargeId = data.chargeId || data.id;
    if (!chargeId) {
      this.logger.warn("payment.succeeded without a chargeId");
      return;
    }

    // Wallet charges can dispatch the webhook before `attachCharge` persists
    // the charge id; fall back to the business reference to avoid missing it.
    const checkout =
      (await this.checkoutService.findByChargeId(chargeId)) ||
      (data.reference
        ? await this.checkoutService.findByReference(data.reference)
        : null);
    if (!checkout) {
      // The charge was created outside this app instance or the local checkout
      // was not recorded yet. Acknowledge so MCOM does not retry forever.
      this.logger.warn(
        `No local checkout found for paid charge ${chargeId} (reference: ${data.reference || "n/a"})`,
      );
      return;
    }

    // Guide B5: verify the event belongs to this checkout before activation.
    if (
      data.amountMinor &&
      !minorUnitsEqual(data.amountMinor, checkout.amountMinor)
    ) {
      this.logger.error(
        `Refusing MCOM Pay webhook for charge ${chargeId}: amount ${data.amountMinor} does not match local checkout amount ${checkout.amountMinor}`,
      );
      return;
    }
    if (data.mcomUserId) {
      try {
        const expectedPayer =
          await this.checkoutService.resolvePayerMcomUserId(checkout);
        if (data.mcomUserId !== expectedPayer) {
          this.logger.error(
            `Refusing MCOM Pay webhook for charge ${chargeId}: payer ${data.mcomUserId} does not match checkout payer ${expectedPayer}`,
          );
          return;
        }
      } catch {
        // Legacy checkout without a local payer mapping: Central already
        // verified the intent/charge payer, so proceed with local fulfillment.
      }
    }

    const transitioned = await this.checkoutService.markPaid(checkout, {
      ...(data as any),
      id: chargeId,
    });

    if (transitioned || !checkout.fulfilledAt) {
      await this.fulfillmentService.fulfill(checkout);
      await this.checkoutService.markFulfilled(checkout);
    }
  }

  private async handleRefunded(
    payload: McomPaymentWebhookPayload,
  ): Promise<void> {
    const data = payload.data || {};
    const chargeId = data.chargeId || data.id;
    if (!chargeId) {
      this.logger.warn("payment.refunded without a chargeId");
      return;
    }

    const checkout =
      (await this.checkoutService.findByChargeId(chargeId)) ||
      (data.reference
        ? await this.checkoutService.findByReference(data.reference)
        : null);
    if (!checkout) {
      this.logger.warn(
        `No local checkout found for refunded charge ${chargeId}`,
      );
      return;
    }

    // Partial refunds leave the checkout PAID and record the refund metadata
    // (guide B4.3). Only a full refund flips the checkout to REFUNDED.
    const totalRefunded =
      data.totalRefundedMinor ?? data.refundedMinor ?? null;
    const chargeAmount = data.chargeAmountMinor ?? checkout.amountMinor;
    const isFullRefund =
      data.status === "refunded" ||
      (totalRefunded !== null && minorUnitsEqual(totalRefunded, chargeAmount)) ||
      (totalRefunded === null &&
        Boolean(data.amountMinor) &&
        minorUnitsEqual(data.amountMinor, checkout.amountMinor));

    const refundInfo = {
      ...(totalRefunded !== null
        ? { totalRefundedMinor: totalRefunded }
        : {}),
      ...(data.amountMinor ? { lastRefundedMinor: data.amountMinor } : {}),
      ...(data.refundId ? { lastRefundId: data.refundId } : {}),
      ...(data.refundedAt ? { lastRefundedAt: data.refundedAt } : {}),
    };

    if (isFullRefund) {
      await this.checkoutService.markRefunded(
        checkout,
        data as any,
        refundInfo,
      );
      this.logger.log(
        `Marked checkout ${checkout.id} refunded (charge ${chargeId})`,
      );
    } else {
      await this.checkoutService.recordPartialRefund(checkout, refundInfo);
      this.logger.log(
        `Recorded partial refund on checkout ${checkout.id} (charge ${chargeId})`,
      );
    }
  }

  private async handleFailed(
    payload: McomPaymentWebhookPayload,
  ): Promise<void> {
    const data = payload.data || {};
    const chargeId = data.chargeId || data.id;
    if (!chargeId) {
      this.logger.warn("payment.failed without a chargeId");
      return;
    }

    const checkout =
      (await this.checkoutService.findByChargeId(chargeId)) ||
      (data.reference
        ? await this.checkoutService.findByReference(data.reference)
        : null);
    if (!checkout) {
      this.logger.warn(`No local checkout found for failed charge ${chargeId}`);
      return;
    }

    await this.checkoutService.markFailed(
      checkout,
      data.failureReason || "MCOM Pay reported the charge as failed",
    );
    this.logger.log(
      `Marked checkout ${checkout.id} failed (charge ${chargeId})`,
    );
  }
}
