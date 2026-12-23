import { Injectable, InternalServerErrorException, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { ServiceMeshService } from "../service-mesh/services/service-mesh.service";
import {
  DEFAULT_MALL_CLIENT_ID,
  SERVICE_SCOPE_MALL_READ,
  SERVICE_SCOPE_MALL_WRITE,
} from "../service-mesh/constants";

/** Mall product row returned by the partner catalogue. */
export interface MallCatalogProduct {
  id: string;
  title: string;
  sku: string | null;
  price: number;
  salePrice: number | null;
  productType: string | null;
  status: string | null;
  image: string | null;
}

/** Mall service row returned by the partner catalogue. */
export interface MallCatalogService {
  id: string;
  name: string;
  category: string | null;
  pricingModel: string;
  fixedPrice: number | null;
  basePrice: number | null;
  status: string | null;
  image: string | null;
}

export interface MallCatalogBusiness {
  business: {
    id: string;
    name: string;
    email: string | null;
    mcomUserId: string | null;
  };
  products: MallCatalogProduct[];
  services: MallCatalogService[];
}

/** Normalised instrument handle returned by mall. */
export interface MallInstrument {
  type: "voucher" | "gift_card" | "coupon";
  id: string;
  code: string;
  issuanceId?: string | null;
  status?: string | null;
  scope?: Record<string, any> | null;
  balance?: number | null;
  currency?: string | null;
  expiresAt?: string | null;
  [key: string]: any;
}

export interface MallInstrumentScope {
  mode: "ALL" | "LISTINGS" | "ITEMS" | "NO_SCOPE";
  listingIds?: string[];
  productIds?: string[];
  serviceIds?: string[];
}

export interface CreateInstrumentPayload {
  amount: number;
  recipientEmail: string;
  recipientName?: string;
  message?: string;
  businessName: string;
  /** Rewards-generated code so both apps show one code. */
  code?: string;
  /** Coupons only; vouchers/gift cards default to +1 year. */
  expiresAt?: string;
  /** Rewards issuance id — provider idempotency + consumption callbacks. */
  issuanceId?: string;
  /** Mall gift-card template / voucher product / coupon template. */
  templateId?: string;
  /** Mall business the instrument is bound to. */
  businessId?: string;
  /** Product/service scope (partner concept, enforced by Mall). */
  scope?: MallInstrumentScope;
  metadata?: Record<string, any>;
}

export interface MallTemplate {
  id: string;
  kind: string;
  name?: string;
  title?: string;
  description?: string | null;
  [key: string]: any;
}

export interface MallPagedResult<T = any> {
  data: T[];
  meta: {
    itemCount: number;
    totalItems: number;
    itemsPerPage: number;
    totalPages: number;
    currentPage: number;
  };
}

/**
 * MCOM Mall partner client.
 *
 * Reward-instrument creation and catalogue reads now run over the zero-hop
 * service mesh (`POST /api/v1/partner/instruments/*`, `GET /api/v1/partner/catalog/*`)
 * with a short-lived RS256 service token — there is no shared API key or IP
 * allowlist between the apps (handbook v3 §5, §13).
 *
 * Mall plan listing now also uses the mesh (`GET /api/v1/plans`, mall:read).
 * The browser SSO handoff still signs the short-lived Mall login token because
 * Mall's `/auth/sso` verifies it with Mall's own `SSO_SECRET`. Configure that
 * value here as `MALL_SSO_SECRET` (the same value Central signs Mall handshake
 * tokens with; `SSO_HANDSHAKE_SECRETS["mcom-mall"]`). `SSO_SECRET` remains a
 * fallback for deployments that share one SSO secret. The Central user id is
 * resolved over the mesh when the local account is not linked yet.
 */
@Injectable()
export class MallIntegrationService {
  private readonly logger = new Logger(MallIntegrationService.name);
  private ssoSecret: string;

  constructor(
    private configService: ConfigService,
    private jwtService: JwtService,
    private serviceMesh: ServiceMeshService,
  ) {
    // Mall verifies `/auth/sso` with its own SSO secret, which differs from
    // Rewards' incoming SSO secret when per-client handshake secrets are used.
    this.ssoSecret =
      this.configService.get<string>("MALL_SSO_SECRET") ||
      this.configService.get<string>("SSO_SECRET") ||
      "";

    if (process.env.NODE_ENV === "production" && !this.ssoSecret) {
      throw new Error(
        "MALL_SSO_SECRET (or SSO_SECRET) must be configured in production",
      );
    }

    // Dev-only fallback — never ship a known constant secret to production.
    this.ssoSecret = this.ssoSecret || "dev-sso-secret";
  }

  private get mallClientId(): string {
    return (
      this.configService.get<string>("MCOM_MALL_CLIENT_ID") ||
      DEFAULT_MALL_CLIENT_ID
    );
  }

  // ─── Partner catalogue (mesh, mall:read) ────────────────────────────────────

  /** Resolve a mall business (and its catalogue) by owner Central id or email. */
  async getBusiness(identity: {
    mcomUserId?: string;
    email?: string;
  }): Promise<MallCatalogBusiness> {
    const qs = new URLSearchParams();
    if (identity.mcomUserId) qs.set("mcomUserId", identity.mcomUserId);
    if (identity.email) qs.set("email", identity.email);

    return this.serviceMesh.callPeerByClientId<MallCatalogBusiness>(
      this.mallClientId,
      `/api/v1/partner/catalog/business?${qs.toString()}`,
      { method: "GET", timeout: 8_000 },
      SERVICE_SCOPE_MALL_READ,
    );
  }

  async listProducts(businessId: string): Promise<MallCatalogProduct[]> {
    return this.serviceMesh.callPeerByClientId<MallCatalogProduct[]>(
      this.mallClientId,
      `/api/v1/partner/catalog/business/${encodeURIComponent(businessId)}/products`,
      { method: "GET", timeout: 8_000 },
      SERVICE_SCOPE_MALL_READ,
    );
  }

  async listServices(businessId: string): Promise<MallCatalogService[]> {
    return this.serviceMesh.callPeerByClientId<MallCatalogService[]>(
      this.mallClientId,
      `/api/v1/partner/catalog/business/${encodeURIComponent(businessId)}/services`,
      { method: "GET", timeout: 8_000 },
      SERVICE_SCOPE_MALL_READ,
    );
  }

  // ─── Templates (mesh, mall:read) ───────────────────────────────────────────

  async listTemplates(
    kind: "gift-cards" | "vouchers" | "coupons",
    query: {
      businessId?: string;
      mcomUserId?: string;
      email?: string;
      includePlatform?: boolean;
      includeInactive?: boolean;
    } = {},
  ): Promise<{ business?: any; templates: MallTemplate[] }> {
    const qs = new URLSearchParams();
    if (query.businessId) qs.set("businessId", query.businessId);
    if (query.mcomUserId) qs.set("mcomUserId", query.mcomUserId);
    if (query.email) qs.set("email", query.email);
    if (query.includePlatform) qs.set("includePlatform", "true");
    if (query.includeInactive) qs.set("includeInactive", "true");

    return this.serviceMesh.callPeerByClientId(
      this.mallClientId,
      `/api/v1/partner/templates/${kind}?${qs.toString()}`,
      { method: "GET", timeout: 8_000 },
      SERVICE_SCOPE_MALL_READ,
    );
  }

  async getTemplate(
    kind: "gift-cards" | "vouchers" | "coupons",
    id: string,
    query: Record<string, string | undefined> = {},
  ): Promise<any> {
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        qs.set(key, String(value));
      }
    });
    return this.serviceMesh.callPeerByClientId(
      this.mallClientId,
      `/api/v1/partner/templates/${kind}/${encodeURIComponent(id)}?${qs.toString()}`,
      { method: "GET", timeout: 8_000 },
      SERVICE_SCOPE_MALL_READ,
    );
  }

  // ─── Global catalogue (mesh, mall:read; platform callers) ──────────────────

  listGlobalListings(query: Record<string, any> = {}): Promise<MallPagedResult> {
    return this.globalCatalogRead("/api/v1/partner/catalog/listings", query);
  }

  getGlobalListing(id: string): Promise<any> {
    return this.serviceMesh.callPeerByClientId(
      this.mallClientId,
      `/api/v1/partner/catalog/listings/${encodeURIComponent(id)}`,
      { method: "GET", timeout: 8_000 },
      SERVICE_SCOPE_MALL_READ,
    );
  }

  listGlobalProducts(query: Record<string, any> = {}): Promise<MallPagedResult> {
    return this.globalCatalogRead("/api/v1/partner/catalog/products", query);
  }

  listGlobalServices(query: Record<string, any> = {}): Promise<MallPagedResult> {
    return this.globalCatalogRead("/api/v1/partner/catalog/services", query);
  }

  private globalCatalogRead(
    path: string,
    query: Record<string, any>,
  ): Promise<MallPagedResult> {
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        qs.set(key, String(value));
      }
    });
    return this.serviceMesh.callPeerByClientId(
      this.mallClientId,
      `${path}?${qs.toString()}`,
      { method: "GET", timeout: 10_000 },
      SERVICE_SCOPE_MALL_READ,
    );
  }

  // ─── Instrument status / revocation (mesh) ─────────────────────────────────

  getInstrumentStatus(
    kind: "gift_card" | "voucher" | "coupon",
    code: string,
  ): Promise<MallInstrument> {
    const path = this.instrumentPath(kind);
    return this.serviceMesh.callPeerByClientId<MallInstrument>(
      this.mallClientId,
      `/api/v1/partner/instruments/${path}/${encodeURIComponent(code)}`,
      { method: "GET", timeout: 8_000 },
      SERVICE_SCOPE_MALL_READ,
    );
  }

  revokeInstrument(
    kind: "gift_card" | "voucher" | "coupon",
    code: string,
    note?: string,
  ): Promise<any> {
    const path = this.instrumentPath(kind);
    return this.serviceMesh.callPeerByClientId(
      this.mallClientId,
      `/api/v1/partner/instruments/${path}/${encodeURIComponent(code)}/revoke`,
      { method: "POST", data: { note }, timeout: 10_000 },
      SERVICE_SCOPE_MALL_WRITE,
    );
  }

  getMallFrontendUrl(): string {
    const configured =
      this.configService.get<string>("MALL_WEB_URL") ||
      this.configService.get<string>("MALL_FRONTEND_URL") ||
      this.configService.get<string>("MALL_APP_URL");
    if (configured?.trim()) return configured.replace(/\/+$/, "");

    const isProduction =
      this.configService.get<string>("NODE_ENV") === "production" ||
      process.env.NODE_ENV === "production";
    if (!isProduction) {
      throw new Error(
        "MALL_WEB_URL (or MALL_FRONTEND_URL/MALL_APP_URL) must be configured for Mall deep links",
      );
    }

    // Last resort only: never silently emit a non-Mall host in development.
    const central =
      this.configService.get<string>("MCOM_CENTRAL_WEB_URL") ||
      this.configService.get<string>("CENTRAL_WEB_URL");
    if (central?.trim()) {
      this.logger.warn(
        "Mall deep links falling back to the Central web URL; set MALL_WEB_URL",
      );
      return central.replace(/\/+$/, "");
    }
    throw new Error(
      "MALL_WEB_URL (or MALL_FRONTEND_URL/MALL_APP_URL) must be configured for Mall deep links",
    );
  }

  private instrumentPath(kind: "gift_card" | "voucher" | "coupon"): string {
    switch (kind) {
      case "gift_card":
        return "gift-cards";
      case "voucher":
        return "vouchers";
      default:
        return "coupons";
    }
  }

  // ─── Instruments (mesh, mall:write) ─────────────────────────────────────────

  async createVoucher(
    payload: CreateInstrumentPayload,
  ): Promise<MallInstrument> {
    return this.createInstrument("vouchers", payload);
  }

  async createGiftCard(
    payload: CreateInstrumentPayload,
  ): Promise<MallInstrument> {
    return this.createInstrument("gift-cards", payload);
  }

  async createCoupon(
    payload: CreateInstrumentPayload,
  ): Promise<MallInstrument> {
    return this.createInstrument("coupons", payload);
  }

  private async createInstrument(
    kind: "vouchers" | "gift-cards" | "coupons",
    payload: CreateInstrumentPayload,
  ): Promise<MallInstrument> {
    const body = {
      amount: payload.amount,
      recipientEmail: payload.recipientEmail,
      recipientName: payload.recipientName,
      message: payload.message,
      businessName: payload.businessName,
      code: payload.code,
      expiresAt: payload.expiresAt,
      issuanceId: payload.issuanceId,
      templateId: payload.templateId,
      businessId: payload.businessId,
      scope: payload.scope,
      metadata: payload.metadata,
    };

    try {
      return await this.serviceMesh.callPeerByClientId<MallInstrument>(
        this.mallClientId,
        `/api/v1/partner/instruments/${kind}`,
        { method: "POST", data: body, timeout: 10_000 },
        SERVICE_SCOPE_MALL_WRITE,
      );
    } catch (err) {
      this.logger.error(
        `Failed to materialise mall ${kind} instrument: ${(err as Error).message}`,
      );
      throw new InternalServerErrorException(
        "Failed to generate external reward in Mall API",
      );
    }
  }

  // ─── SSO handoff ────────────────────────────────────────────────────────────

  async generateSsoToken(user: {
    email: string;
    name: string;
    role: "business" | "participant" | string;
    phoneNumber?: string;
    centralUserId?: string;
  }) {
    const nameParts = (user.name || "").trim().split(/\s+/).filter(Boolean);
    const payload = {
      email: user.email,
      sub: user.centralUserId || undefined,
      userId: user.centralUserId || undefined,
      role: user.role,
      name: user.name,
      firstName: nameParts[0] || undefined,
      lastName: nameParts.slice(1).join(" ") || undefined,
      phone: user.phoneNumber,
      phoneNumber: user.phoneNumber,
      iss: "mcom-loyalty",
      aud: "mcom-mall",
    };

    if (!payload.sub) {
      throw new InternalServerErrorException(
        "Cannot create Mall SSO token: missing MCOM Central user id",
      );
    }

    const token = this.jwtService.sign(payload, {
      secret: this.ssoSecret,
      expiresIn: "5m",
    });

    return {
      token,
      redirectUrl: `${this.getMallFrontendUrl()}/sso-login?token=${token}`,
    };
  }

  // ─── Plans (legacy listing over the mesh) ──────────────────────────────────

  async getMallPlans(): Promise<any[]> {
    try {
      const data = await this.serviceMesh.callPeerByClientId<any>(
        this.mallClientId,
        "/api/v1/plans",
        { method: "GET", timeout: 10_000 },
        SERVICE_SCOPE_MALL_READ,
      );
      const plans = Array.isArray(data) ? data : (data?.data ?? []);
      return this.flattenMallPlans(plans);
    } catch (error) {
      this.logger.warn(
        `Failed to fetch MCOM Mall plans: ${(error as Error)?.message || "unknown error"}`,
      );
      return [];
    }
  }

  /**
   * MCOM Mall exposes plan families with Standard/Pro/Pro+ variants. The
   * Rewards pricing UI consumes a flat list of sellable plans, so map each
   * active variant to one plan row using its active one-off price.
   */
  private flattenMallPlans(plans: any[]): any[] {
    const result: any[] = [];
    for (const plan of plans ?? []) {
      if (!Array.isArray(plan?.variants)) {
        // Legacy flat tier shape — pass through unchanged.
        result.push(plan);
        continue;
      }
      for (const variant of plan.variants) {
        if (!variant || variant.isActive === false) continue;
        const prices = Array.isArray(variant.prices) ? variant.prices : [];
        const activePrice =
          prices.find((price: any) => price?.isActive !== false) ?? prices[0];
        const amount = Number(activePrice?.amount ?? 0);
        const rawTier = String(
          variant.tierLevel?.name ?? variant.tierLevel?.tier ?? "STANDARD",
        );
        const tierLabel =
          rawTier === "PRO_PLUS"
            ? "Pro+"
            : rawTier.charAt(0).toUpperCase() +
              rawTier.slice(1).toLowerCase();
        result.push({
          id: variant.id,
          name: `${plan.name} · ${tierLabel}`,
          description: plan.description ?? undefined,
          monthlyPrice: amount,
          quarterlyPrice: amount,
          annualPrice: amount,
          features: variant.features ?? [],
          configuration: variant.configuration ?? {},
          isActive: plan.isActive !== false && variant.isActive !== false,
          isDefault: false,
          type: "standard",
          trialDuration: variant.tierLevel?.durationDays ?? undefined,
          seasonId: undefined,
          created_at: plan.created_at ?? plan.createdAt,
          updated_at: plan.updated_at ?? plan.updatedAt,
        });
      }
    }
    return result;
  }
}
