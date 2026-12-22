import { RewardIssuanceStatus } from "../enums/partner-reward.enums";
import {
  FulfilmentKind,
  FulfilmentProvider,
  FulfilmentStatus,
} from "../../reward-fulfilment/reward-fulfilment.enums";
import { RewardType } from "../../rewards/enums/reward-type.enum";

export type PartnerRewardGuideState =
  | "available"
  | "processing"
  | "reserved"
  | "failed"
  | "redeemed"
  | "expired"
  | "revoked";

export interface PartnerRewardGuideLink {
  label: string;
  url: string;
}

/**
 * Structured, per-reward "How to use" guidance shown in the first-party
 * Partner Rewards page. Mirrors FundOrDonate's `RewardInstructions` shape
 * (headline/body/code/links/note) and adds ordered steps + reward kind/state.
 */
export interface PartnerRewardHowToUse {
  state: PartnerRewardGuideState;
  stateLabel: string;
  kindLabel: string;
  headline: string;
  body: string;
  steps: string[];
  code: string | null;
  codeLabel: string | null;
  links: PartnerRewardGuideLink[];
  note: string | null;
}

export interface PartnerRewardGuidanceInput {
  rewardTitle?: string | null;
  rewardType?: string | null;
  reward_type?: string | null;
  status?: string | null;
  fulfilmentProvider?: string | null;
  fulfilment_provider?: string | null;
  fulfilmentKind?: string | null;
  fulfilment_kind?: string | null;
  fulfilmentStatus?: string | null;
  fulfilment_status?: string | null;
  fulfilmentCode?: string | null;
  fulfilment_code?: string | null;
  fulfilmentError?: string | null;
  fulfilment_error?: string | null;
  code?: string | null;
  value?: number | string | null;
  pointsAwarded?: number | null;
  points_awarded?: number | null;
  quantity?: number | null;
  expiresAt?: string | Date | null;
  expires_at?: string | Date | null;
  redeemedAt?: string | Date | null;
  redeemed_at?: string | Date | null;
  metadata?: Record<string, any> | null;
  recipient?: { userType?: string | null; user_type?: string | null } | null;
  [key: string]: unknown;
}

export interface BuildPartnerRewardGuideOptions {
  /** Provider-rendered deep link (Mall storefront/marketplace or Central). */
  deepLink?: string | null;
  /** Injectable clock for deterministic tests. */
  now?: Date;
}

type GuidanceRecord = Record<string, any>;

const asRecord = (value: unknown): GuidanceRecord =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as GuidanceRecord)
    : {};

const pick = (record: GuidanceRecord, camel: string, snake?: string): unknown =>
  record?.[camel] ?? (snake ? record?.[snake] : undefined);

const firstString = (...values: unknown[]): string | null => {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
};

const upper = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const normalised = value.trim().toUpperCase();
  return normalised || null;
};

const lower = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const normalised = value.trim().toLowerCase();
  return normalised || null;
};

const toPositiveNumber = (...values: unknown[]): number | null => {
  for (const value of values) {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
};

const asStringArray = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter(
        (item): item is string => typeof item === "string" && !!item.trim(),
      )
    : [];

const parseDate = (value: unknown): Date | null => {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatDate = (date: Date): string =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);

const formatMoney = (value: number): string => `£${value.toFixed(2)}`;

const joinNotes = (parts: Array<string | null | undefined>): string | null => {
  const clean = parts.filter((part): part is string => Boolean(part?.trim()));
  return clean.length ? clean.join(" ") : null;
};

const isSafeHttpUrl = (value: string | null): value is string =>
  Boolean(value && /^https?:\/\//i.test(value.trim()));

const buildLink = (
  label: string,
  url: string | null | undefined,
): PartnerRewardGuideLink[] => {
  const trimmed = typeof url === "string" ? url.trim() : "";
  return isSafeHttpUrl(trimmed) ? [{ label, url: trimmed }] : [];
};

function resolveGuideState(args: {
  status: string;
  fulfilmentStatus: string | null;
  expiresAt: Date | null;
  now: Date;
}): PartnerRewardGuideState {
  const { status, fulfilmentStatus, expiresAt, now } = args;
  const expiredByDate = Boolean(
    expiresAt && expiresAt.getTime() <= now.getTime(),
  );

  if (
    status === RewardIssuanceStatus.REVOKED ||
    fulfilmentStatus === FulfilmentStatus.REVOKED
  ) {
    return "revoked";
  }
  if (status === RewardIssuanceStatus.REDEEMED) return "redeemed";
  if (
    status === RewardIssuanceStatus.EXPIRED ||
    (expiredByDate &&
      (status === RewardIssuanceStatus.ISSUED ||
        status === RewardIssuanceStatus.RESERVED))
  ) {
    return "expired";
  }
  if (
    status === RewardIssuanceStatus.FAILED ||
    fulfilmentStatus === FulfilmentStatus.FAILED
  ) {
    return "failed";
  }
  if (
    status === "PENDING" ||
    fulfilmentStatus === FulfilmentStatus.PENDING ||
    fulfilmentStatus === FulfilmentStatus.PENDING_IDENTITY ||
    fulfilmentStatus === FulfilmentStatus.PENDING_CONFLICT
  ) {
    return "processing";
  }
  if (status === RewardIssuanceStatus.RESERVED) return "reserved";
  return "available";
}

function effectiveKind(reward: PartnerRewardGuidanceInput): string | null {
  const provider = upper(
    reward.fulfilmentProvider ?? reward.fulfilment_provider,
  );
  const rawKind = upper(reward.fulfilmentKind ?? reward.fulfilment_kind);
  // Internal rewards created by the wizard default to NONE + MALL_DISCOUNT.
  // Never present those as a Mall discount or as already delivered.
  if (provider === FulfilmentProvider.NONE) return null;
  return rawKind;
}

function isPointOfferReward(
  reward: PartnerRewardGuidanceInput,
  kind: string | null,
): boolean {
  const rewardType = lower(reward.rewardType ?? reward.reward_type) ?? "";
  if (rewardType === RewardType.POINT_OFFER.toLowerCase()) return true;
  if (kind) return false;
  return (
    toPositiveNumber(reward.pointsAwarded ?? reward.points_awarded) !== null
  );
}

function isPhysicalReward(reward: PartnerRewardGuidanceInput): boolean {
  return (
    lower(reward.rewardType ?? reward.reward_type) ===
    RewardType.PHYSICAL_PRODUCT.toLowerCase()
  );
}

function mallKindVerb(kind: string | null): string {
  switch (kind) {
    case FulfilmentKind.MALL_GIFT_CARD:
      return "gift card";
    case FulfilmentKind.MALL_COUPON:
      return "coupon";
    case FulfilmentKind.MALL_VOUCHER:
    default:
      return "voucher";
  }
}

function resolveKindLabel(
  kind: string | null,
  flags: { isPointOffer: boolean; isPhysical: boolean },
): string {
  switch (kind) {
    case FulfilmentKind.MALL_DISCOUNT:
      return "MCOM Mall discount";
    case FulfilmentKind.MALL_GIFT_CARD:
      return "MCOM Mall gift card";
    case FulfilmentKind.MALL_VOUCHER:
      return "MCOM Mall voucher";
    case FulfilmentKind.MALL_COUPON:
      return "MCOM Mall coupon";
    case FulfilmentKind.CENTRAL_MEMBERSHIP:
      return "MCOM membership";
    case FulfilmentKind.CENTRAL_ACCESS_PASS:
      return "MCOM access pass";
    case FulfilmentKind.CENTRAL_COUPON:
      return "MCOM Central coupon";
    default:
      if (flags.isPointOffer) return "MCOM Rewards points";
      if (flags.isPhysical) return "Physical reward";
      return "Partner reward";
  }
}

function stateLabelFor(state: PartnerRewardGuideState): string {
  switch (state) {
    case "available":
      return "Ready to use";
    case "processing":
      return "Processing";
    case "reserved":
      return "Reserved";
    case "failed":
      return "Delivery failed";
    case "redeemed":
      return "Used";
    case "expired":
      return "Expired";
    case "revoked":
      return "Revoked";
  }
}

function buildUnavailableGuide(args: {
  state: Exclude<PartnerRewardGuideState, "available">;
  kindLabel: string;
  fulfilmentStatus: string | null;
  fulfilmentError: string | null;
  expiresAt: Date | null;
  redeemedAt: Date | null;
}): PartnerRewardHowToUse {
  const {
    state,
    kindLabel,
    fulfilmentStatus,
    fulfilmentError,
    expiresAt,
    redeemedAt,
  } = args;
  const base = {
    state,
    stateLabel: stateLabelFor(state),
    kindLabel,
    code: null,
    codeLabel: null,
    links: [] as PartnerRewardGuideLink[],
  };

  if (state === "expired") {
    return {
      ...base,
      headline: "This reward has expired",
      body: expiresAt
        ? `This reward expired on ${formatDate(expiresAt)} and can no longer be used.`
        : "This reward has passed its expiry date and can no longer be used.",
      steps: [],
      note: null,
    };
  }

  if (state === "redeemed") {
    return {
      ...base,
      headline: "This reward has been used",
      body: redeemedAt
        ? `This reward was used on ${formatDate(redeemedAt)}.`
        : "This reward has already been used.",
      steps: [],
      note: null,
    };
  }

  if (state === "revoked") {
    return {
      ...base,
      headline: "This reward was revoked",
      body: "This reward was revoked by the issuer and can no longer be used.",
      steps: [],
      note: null,
    };
  }

  if (state === "failed") {
    return {
      ...base,
      headline: "We couldn't deliver this reward",
      body: fulfilmentError
        ? `We couldn't deliver this reward: ${fulfilmentError}`
        : "We couldn't deliver this reward automatically. Our team has been notified.",
      steps: [
        "No action is needed from you right now.",
        "MCOM Rewards will retry delivery where possible. Contact support if the reward still isn't available.",
      ],
      note: null,
    };
  }

  if (state === "reserved") {
    return {
      ...base,
      headline: "This reward is reserved",
      body: "This reward is currently reserved while a checkout is in progress.",
      steps: [
        "Return to the checkout where you are using this reward.",
        "Complete the purchase to use it, or cancel the checkout to release it back to your account.",
      ],
      note: null,
    };
  }

  // processing
  if (fulfilmentStatus === FulfilmentStatus.PENDING_IDENTITY) {
    return {
      ...base,
      headline: "We need to link your MCOM account",
      body: "This reward couldn't be linked to your MCOM account yet, so it hasn't been delivered.",
      steps: [
        "Make sure you're signed in to the MCOM account linked to the partner account where you earned this reward.",
        "Contact MCOM Rewards support if you need help linking the account.",
      ],
      note: "Once linked, MCOM Rewards will deliver the reward automatically.",
    };
  }

  if (fulfilmentStatus === FulfilmentStatus.PENDING_CONFLICT) {
    return {
      ...base,
      headline: "Your reward is on hold",
      body: "MCOM Rewards is resolving a membership conflict before this reward can be delivered.",
      steps: [
        "No action is needed from you right now.",
        "The reward will update automatically once the issue is resolved.",
      ],
      note: "Our team has been notified.",
    };
  }

  return {
    ...base,
    headline: "We're preparing your reward",
    body: "MCOM Rewards is delivering this reward. Your code or access details will appear here once delivery completes.",
    steps: [
      "No action is needed right now.",
      "Check this page again shortly for your reward details.",
    ],
    note: null,
  };
}

export function buildPartnerRewardGuide(
  reward: PartnerRewardGuidanceInput,
  options: BuildPartnerRewardGuideOptions = {},
): PartnerRewardHowToUse {
  const metadata = asRecord(reward.metadata);
  const fulfilmentMeta = asRecord(pick(metadata, "fulfilment"));
  const mallTargets = asRecord(pick(metadata, "mallTargets", "mall_targets"));
  const recipient = asRecord(reward.recipient);
  const isBusiness =
    lower(
      pick(recipient, "userType", "user_type") ??
        reward.recipient?.userType ??
        reward.recipient?.user_type,
    ) === "business";

  const now = options.now ?? new Date();
  const status = upper(reward.status) ?? RewardIssuanceStatus.ISSUED;
  const fulfilmentStatus = upper(
    reward.fulfilmentStatus ?? reward.fulfilment_status,
  );
  const expiresAt = parseDate(reward.expiresAt ?? reward.expires_at);
  const redeemedAt = parseDate(reward.redeemedAt ?? reward.redeemed_at);
  const state = resolveGuideState({
    status,
    fulfilmentStatus,
    expiresAt,
    now,
  });

  const kind = effectiveKind(reward);
  const flags = {
    isPointOffer: isPointOfferReward(reward, kind),
    isPhysical: isPhysicalReward(reward),
  };
  const kindLabel = resolveKindLabel(kind, flags);
  const fulfilmentError = firstString(
    reward.fulfilmentError ?? reward.fulfilment_error,
  );

  if (state !== "available") {
    return buildUnavailableGuide({
      state,
      kindLabel,
      fulfilmentStatus,
      fulfilmentError,
      expiresAt,
      redeemedAt,
    });
  }

  const rawCode = firstString(
    reward.fulfilmentCode,
    reward.fulfilment_code,
    reward.code,
  );
  const usableCode = rawCode || null;
  const deepLink = firstString(options.deepLink);
  const businessId = firstString(
    pick(mallTargets, "businessId", "business_id"),
    pick(fulfilmentMeta, "businessId", "business_id"),
    pick(metadata, "businessId", "business_id"),
  );
  const businessName = firstString(
    pick(mallTargets, "businessName", "business_name"),
    pick(fulfilmentMeta, "businessName", "business_name"),
    pick(metadata, "businessName", "business_name"),
  );
  const quantity = toPositiveNumber(reward.quantity);
  const expiryNote = expiresAt ? `Use before ${formatDate(expiresAt)}.` : null;
  const providerNote = businessName ? `Provided by ${businessName}.` : null;
  const quantityNote =
    quantity && quantity > 1 ? `Quantity: ${quantity}.` : null;

  const mallDestination = businessName
    ? `${businessName}'s MCOM Mall storefront`
    : businessId
      ? "the business's MCOM Mall storefront"
      : "MCOM Mall";

  // ── Mall discount (automatic at checkout, no code) ───────────────────────
  if (kind === FulfilmentKind.MALL_DISCOUNT) {
    const discountType = lower(
      pick(mallTargets, "discountType", "discount_type"),
    );
    const discountValue = toPositiveNumber(
      pick(mallTargets, "discountValue", "discount_value"),
    );
    const discountLabel =
      discountValue == null
        ? null
        : discountType === "fixed"
          ? `${formatMoney(discountValue)} off`
          : discountType === "percentage"
            ? `${discountValue}% off`
            : `${formatMoney(discountValue)} off`;

    const scopeRaw = upper(pick(mallTargets, "scope"));
    const fulfilmentScope = asRecord(fulfilmentMeta.scope);
    const scopeMode = upper(fulfilmentScope.mode);
    const targetProductIds = asStringArray(
      pick(mallTargets, "productIds", "product_ids"),
    );
    const targetServiceIds = asStringArray(
      pick(mallTargets, "serviceIds", "service_ids"),
    );
    const scopeProductIds = asStringArray(
      pick(fulfilmentScope, "productIds", "product_ids"),
    );
    const scopeServiceIds = asStringArray(
      pick(fulfilmentScope, "serviceIds", "service_ids"),
    );
    const productIds = targetProductIds.length
      ? targetProductIds
      : scopeProductIds;
    const serviceIds = targetServiceIds.length
      ? targetServiceIds
      : scopeServiceIds;
    const itemCount = productIds.length + serviceIds.length;
    const isSpecific =
      scopeRaw === "SPECIFIC" ||
      scopeMode === "ITEMS" ||
      scopeMode === "LISTINGS";

    const minSpend = toPositiveNumber(
      pick(mallTargets, "minSpend", "min_spend"),
    );
    const maxDiscount = toPositiveNumber(
      pick(mallTargets, "maxDiscount", "max_discount"),
    );
    const links = buildLink(
      businessId ? "Open MCOM Mall storefront" : "Open MCOM Mall",
      deepLink,
    );
    const openStep = links.length
      ? `Open ${mallDestination} using the button below.`
      : `Open ${mallDestination}.`;

    return {
      state: "available",
      stateLabel: stateLabelFor("available"),
      kindLabel,
      headline: "How to use your MCOM Mall discount",
      body: discountLabel
        ? `Get ${discountLabel} at MCOM Mall checkout. No code is needed — the discount is applied automatically.`
        : "This discount is applied automatically at MCOM Mall checkout. No code is needed.",
      steps: [
        openStep,
        isSpecific
          ? "Add the selected eligible items to your basket."
          : "Add eligible items to your basket.",
        "Go to checkout — the discount is applied automatically.",
      ],
      code: null,
      codeLabel: null,
      links,
      note: joinNotes([
        isSpecific
          ? `Applies only to selected items${itemCount ? ` (${itemCount})` : ""}.`
          : null,
        minSpend ? `Minimum spend ${formatMoney(minSpend)}.` : null,
        maxDiscount ? `Maximum discount ${formatMoney(maxDiscount)}.` : null,
        expiryNote,
        providerNote,
        quantityNote,
      ]),
    };
  }

  // ── Mall code instruments: gift card / voucher / coupon ──────────────────
  if (
    kind === FulfilmentKind.MALL_GIFT_CARD ||
    kind === FulfilmentKind.MALL_VOUCHER ||
    kind === FulfilmentKind.MALL_COUPON
  ) {
    const noun = mallKindVerb(kind);
    const codeLabel =
      kind === FulfilmentKind.MALL_GIFT_CARD
        ? "Gift card code"
        : kind === FulfilmentKind.MALL_COUPON
          ? "Coupon code"
          : "Voucher code";
    const links = buildLink(
      businessId ? "Open MCOM Mall storefront" : "Open MCOM Mall",
      deepLink,
    );
    const openStep = links.length
      ? `Open ${mallDestination} using the button below.`
      : `Open ${mallDestination}.`;
    return {
      state: "available",
      stateLabel: stateLabelFor("available"),
      kindLabel,
      headline: `How to use your MCOM Mall ${noun}`,
      body:
        kind === FulfilmentKind.MALL_GIFT_CARD
          ? "Use this gift card at MCOM Mall checkout by entering the code below."
          : `Use this ${noun} at MCOM Mall checkout by entering the code below.`,
      steps: [
        ...(usableCode ? ["Copy the code above."] : []),
        openStep,
        "Add the item or items you want to buy to your basket.",
        usableCode
          ? `Enter the ${noun} code at checkout to apply your reward.`
          : "At checkout, apply this reward. If no code is shown, check back shortly or contact support.",
      ],
      code: usableCode,
      codeLabel,
      links,
      note: joinNotes([
        usableCode
          ? null
          : "Your reward code isn't available yet. Reopen this guide shortly or contact support.",
        expiryNote,
        providerNote,
        quantityNote,
      ]),
    };
  }

  // ── Central membership (entitlement activated automatically, no code) ────
  if (kind === FulfilmentKind.CENTRAL_MEMBERSHIP) {
    const links = buildLink("Open MCOM Central", deepLink);
    const openStep = links.length
      ? "Open MCOM Central using the button below."
      : "Open MCOM Central.";
    return {
      state: "available",
      stateLabel: stateLabelFor("available"),
      kindLabel,
      headline: "How to use your MCOM membership",
      body: isBusiness
        ? "Your business's MCOM membership has been activated in MCOM Central. No code is needed."
        : "Your MCOM membership has been activated in MCOM Central. No code is needed.",
      steps: [
        openStep,
        "Sign in with your MCOM account.",
        "Your membership is already active — no code is needed.",
      ],
      code: null,
      codeLabel: null,
      links,
      note: expiresAt ? `Active until ${formatDate(expiresAt)}.` : null,
    };
  }

  // ── Central access pass ───────────────────────────────────────────────────
  if (kind === FulfilmentKind.CENTRAL_ACCESS_PASS) {
    const links = buildLink("Open MCOM Central", deepLink);
    const openStep = links.length
      ? "Open MCOM Central using the button below."
      : "Open MCOM Central.";
    return {
      state: "available",
      stateLabel: stateLabelFor("available"),
      kindLabel,
      headline: "How to use your MCOM access pass",
      body: isBusiness
        ? "Redeem this access pass code in MCOM Central to activate the access pass for your business."
        : "Redeem this access pass code in MCOM Central to activate your access pass.",
      steps: [
        ...(usableCode ? ["Copy the access pass code above."] : []),
        openStep,
        usableCode
          ? "Enter the access pass code when prompted to activate your pass."
          : "Follow the prompts in MCOM Central to activate your pass. If your code is missing, contact support.",
      ],
      code: usableCode,
      codeLabel: "Access pass code",
      links,
      note: joinNotes([
        usableCode
          ? null
          : "Your access pass code isn't available yet. Reopen this guide shortly or contact support.",
        expiryNote,
      ]),
    };
  }

  // ── Central coupon ────────────────────────────────────────────────────────
  if (kind === FulfilmentKind.CENTRAL_COUPON) {
    const links = buildLink("Open MCOM Central", deepLink);
    const openStep = links.length
      ? "Open MCOM Central using the button below."
      : "Open MCOM Central.";
    return {
      state: "available",
      stateLabel: stateLabelFor("available"),
      kindLabel,
      headline: "How to use your MCOM Central coupon",
      body: "Use this coupon at MCOM Central membership or access checkout. It is not valid on MCOM Mall products.",
      steps: [
        ...(usableCode ? ["Copy the coupon code above."] : []),
        openStep,
        usableCode
          ? "Enter the coupon code at checkout for a membership or access pass."
          : "Follow the prompts in MCOM Central to use this coupon. If your code is missing, contact support.",
      ],
      code: usableCode,
      codeLabel: "Coupon code",
      links,
      note: joinNotes([
        "Not valid on MCOM Mall products.",
        usableCode
          ? null
          : "Your coupon code isn't available yet. Reopen this guide shortly or contact support.",
        expiryNote,
      ]),
    };
  }

  // ── Points credited to MCOM Rewards balance ───────────────────────────────
  if (flags.isPointOffer) {
    const points = toPositiveNumber(
      reward.pointsAwarded ?? reward.points_awarded,
      reward.value,
    );
    return {
      state: "available",
      stateLabel: stateLabelFor("available"),
      kindLabel,
      headline: "How to use your MCOM Rewards points",
      body: points
        ? `${points} points have been added to your MCOM Rewards balance.`
        : "Your points have been added to your MCOM Rewards balance.",
      steps: [
        "Points are credited automatically — no code is needed.",
        "Open your MCOM Rewards account and use your points when redeeming eligible rewards.",
      ],
      code: null,
      codeLabel: null,
      links: [],
      note: null,
    };
  }

  // ── Physical / operational rewards ────────────────────────────────────────
  if (flags.isPhysical) {
    const links = buildLink("Open reward", deepLink);
    return {
      state: "available",
      stateLabel: stateLabelFor("available"),
      kindLabel,
      headline: "How to use your physical reward",
      body: "This is a physical reward fulfilled by the issuer or partner. They will arrange delivery or collection with you.",
      steps: [
        ...(usableCode ? ["Keep the reward code handy."] : []),
        "The issuer will contact you to arrange delivery or collection.",
      ],
      code: usableCode,
      codeLabel: "Reward code",
      links,
      note: joinNotes([expiryNote, providerNote, quantityNote]),
    };
  }

  // ── Generic / legacy fulfilment: never guess Mall vs Central ──────────────
  const links = buildLink("Open reward", deepLink);
  const genericSteps: string[] = [];
  if (usableCode) genericSteps.push("Copy the code above.");
  if (links.length)
    genericSteps.push("Open the reward using the button below.");
  if (usableCode) {
    genericSteps.push("Show or enter the code when prompted.");
  } else if (!links.length) {
    genericSteps.push(
      "Check the issuing partner's app or emails for delivery details.",
    );
    genericSteps.push(
      "If this reward has a Claim button on its card, use it once you have received the reward.",
    );
    genericSteps.push("Contact MCOM Rewards support if you need help.");
  }

  return {
    state: "available",
    stateLabel: stateLabelFor("available"),
    kindLabel,
    headline: "How to use your reward",
    body: usableCode
      ? "Use the code below to redeem this reward. If a button is shown, open it to continue with the provider."
      : links.length
        ? "Open the reward using the button below and follow the provider's instructions."
        : "This reward is fulfilled by the issuer. Follow the issuer's instructions to use it.",
    steps: genericSteps,
    code: usableCode,
    codeLabel: usableCode ? "Redemption code" : null,
    links,
    note: joinNotes([expiryNote, providerNote, quantityNote]),
  };
}
