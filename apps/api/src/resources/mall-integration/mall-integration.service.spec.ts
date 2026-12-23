import { MallIntegrationService } from "./mall-integration.service";

const makeConfig = (overrides: Record<string, string> = {}) => {
  const values: Record<string, string> = {
    MALL_API_URL: "https://api.mall.mcom.com",
    MALL_API_KEY: "legacy-key",
    SSO_SECRET: "legacy-sso",
    MCOM_MALL_CLIENT_ID: "mcom-mall",
    ...overrides,
  };
  return { get: jest.fn((key: string) => values[key]) } as any;
};

describe("MallIntegrationService (partner mesh client)", () => {
  let mesh: any;
  let service: MallIntegrationService;

  beforeEach(() => {
    mesh = { callPeerByClientId: jest.fn().mockResolvedValue({ ok: true }) };
    service = new MallIntegrationService(
      makeConfig(),
      {} as any,
      mesh,
    );
  });

  it("materialises a voucher via /partner/instruments with mall:write and a shared code", async () => {
    mesh.callPeerByClientId.mockResolvedValue({
      type: "voucher",
      id: "v-1",
      code: "MCOM-ABC",
    });

    const result = await service.createVoucher({
      amount: 25,
      recipientEmail: "jane@example.com",
      businessName: "Acme Ltd",
      code: "MCOM-ABC",
    });

    expect(result).toEqual({ type: "voucher", id: "v-1", code: "MCOM-ABC" });
    expect(mesh.callPeerByClientId).toHaveBeenCalledWith(
      "mcom-mall",
      "/api/v1/partner/instruments/vouchers",
      expect.objectContaining({
        method: "POST",
        data: expect.objectContaining({ amount: 25, code: "MCOM-ABC" }),
      }),
      "mall:write",
    );
  });

  it("resolves the mall business catalogue with mall:read", async () => {
    await service.getBusiness({ mcomUserId: "central-1" });

    const [clientId, path, , scope] = mesh.callPeerByClientId.mock.calls[0];
    expect(clientId).toBe("mcom-mall");
    expect(path).toContain("/api/v1/partner/catalog/business?");
    expect(path).toContain("mcomUserId=central-1");
    expect(scope).toBe("mall:read");
  });

  it("surfaces a 500 when the mall instrument call fails", async () => {
    mesh.callPeerByClientId.mockRejectedValue(new Error("ECONNREFUSED"));

    await expect(
      service.createGiftCard({
        amount: 10,
        recipientEmail: "jane@example.com",
        businessName: "Acme Ltd",
      }),
    ).rejects.toBeDefined();
  });

  it("loads Mall plans over the service mesh with mall:read", async () => {
    mesh.callPeerByClientId.mockResolvedValue([
      {
        id: "plan-1",
        name: "Gold",
        description: "Gold plan",
        isActive: true,
        variants: [
          {
            id: "variant-1",
            isActive: true,
            tierLevel: { name: "STANDARD" },
            features: ["Priority support"],
            configuration: { quotas: {} },
            prices: [{ amount: 29.99, isActive: true }],
          },
        ],
      },
    ]);

    const plans = await service.getMallPlans();
    expect(plans).toEqual([
      expect.objectContaining({
        id: "variant-1",
        name: "Gold · Standard",
        quarterlyPrice: 29.99,
        annualPrice: 29.99,
        features: ["Priority support"],
        isActive: true,
        type: "standard",
      }),
    ]);
    expect(mesh.callPeerByClientId).toHaveBeenCalledWith(
      "mcom-mall",
      "/api/v1/plans",
      expect.objectContaining({ method: "GET" }),
      "mall:read",
    );
  });
});

describe("MallIntegrationService deep-link base URL", () => {
  const build = (values: Record<string, string | undefined>) =>
    new MallIntegrationService(
      {
        get: <T = string>(key: string) => values[key] as T | undefined,
      } as any,
      {} as any,
      {} as any,
    );

  it("prefers MALL_WEB_URL", () => {
    const service = build({
      MALL_WEB_URL: "http://localhost:3003/",
      MALL_APP_URL: "http://localhost:9999",
      NODE_ENV: "development",
    });
    expect(service.getMallFrontendUrl()).toBe("http://localhost:3003");
  });

  it("falls back through MALL_FRONTEND_URL and MALL_APP_URL", () => {
    expect(
      build({
        MALL_FRONTEND_URL: "https://mall-frontend.example",
        MALL_APP_URL: "http://localhost:9999",
      }).getMallFrontendUrl(),
    ).toBe("https://mall-frontend.example");

    expect(
      build({ MALL_APP_URL: "http://localhost:3003" }).getMallFrontendUrl(),
    ).toBe("http://localhost:3003");
  });

  it("builds the SSO redirect against the configured Mall frontend", async () => {
    const jwt = { sign: jest.fn().mockReturnValue("sso-token") };
    const service = new MallIntegrationService(
      {
        get: <T = string>(key: string) =>
          ({
            MALL_WEB_URL: "http://localhost:3003",
            SSO_SECRET: "legacy-sso",
          })[key] as T | undefined,
      } as any,
      jwt as any,
      {} as any,
    );

    const result = await service.generateSsoToken({
      email: "owner@example.com",
      name: "Owner",
      role: "business",
      centralUserId: "central-user-1",
    });

    expect(result.redirectUrl).toBe(
      "http://localhost:3003/sso-login?token=sso-token",
    );
    expect(jwt.sign).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "owner@example.com",
        sub: "central-user-1",
        iss: "mcom-loyalty",
        aud: "mcom-mall",
      }),
      expect.objectContaining({ secret: "legacy-sso" }),
    );
  });

  it("signs the Mall SSO token with MALL_SSO_SECRET when configured", async () => {
    const jwt = { sign: jest.fn().mockReturnValue("sso-token") };
    const service = new MallIntegrationService(
      {
        get: <T = string>(key: string) =>
          ({
            MALL_WEB_URL: "http://localhost:3003",
            MALL_SSO_SECRET: "mall-handshake-secret",
            SSO_SECRET: "rewards-own-secret",
          })[key] as T | undefined,
      } as any,
      jwt as any,
      {} as any,
    );

    await service.generateSsoToken({
      email: "owner@example.com",
      name: "Owner",
      role: "business",
      centralUserId: "central-user-1",
    });

    expect(jwt.sign).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ secret: "mall-handshake-secret" }),
    );
  });

  it("never falls back to the Central host outside production", () => {
    const service = build({
      NODE_ENV: "development",
      MCOM_CENTRAL_WEB_URL: "http://localhost:3000",
    });
    expect(() => service.getMallFrontendUrl()).toThrow(/MALL_WEB_URL/);
  });
});
