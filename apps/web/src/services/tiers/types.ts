export interface TierResponse {
    id: string;
    name: string;
    status: string;
    createdAt: string;
    updatedAt: string;
    monthlyPrice?: string;
    annualPrice?: string;
    quarterlyPrice?: string;
    features?: string[];
    stripeMonthlyPriceId?: string | null;
    stripeQuarterlyPriceId?: string | null;
    stripeAnnualPriceId?: string | null;
    paypalMonthlyPlanId?: string | null;
    paypalQuarterlyPlanId?: string | null;
    paypalAnnualPlanId?: string | null;
    qrCodeCount?: number;
    deletedAt?: string | null;
    configuration?: {
        quotas: {
            maxActiveCampaigns: number;
            maxRewardsPerCampaign: number;
            monthlyPointsAllowance: number;
        };
        featureFlags: {
            canEditAdminTemplates: boolean;
            canCreateCampaignFromScratch: boolean;
            hasAccessToAdvancedAnalytics: boolean;
        };
        progressBonuses: {
            activeCampaignBonus: number;
            partnerCampaignBonus: number;
            trustedCampaignBonus: number;
        };
    };
    // Seasonal / New fields
    type?: string;
    startDate?: string;
    endDate?: string;
    fixedPrice?: number;
    colorCode?: string;
    description?: string;
    season?: Season;
}

export interface Season {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    description?: string;
    textColor?: string;
    bgColor?: string;
    borderColor?: string;
}

export interface GetTiersResponse {
    data: TierResponse[];
    total: number;
    page: number;
    limit: number;
}

export interface Subscription {
    id: string;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
    userId: string;
    userType: string;
    status: string;
    planType: string;
    startsAt: string;
    expiresAt: string;
    isTrial: boolean;
    tier: TierResponse;
}

export interface BillingHistory {
    id: string;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
    userType: string;
    amount: string;
    paymentProvider: string;
    transactionId: string;
    status: string;
    membership: Subscription;
}

export interface BusinessSubscriptionResponse {
    tier: string;
    status: string;
    features: string[];
    expiresAt?: string | null;
    planType?: string;
    isTrial?: boolean;
}

export interface CentralPackage {
    platform: string;
    packageName: string;
    planName: string;
    status: "active" | "inactive" | "expired";
    limits: Record<string, number>;
    expiresAt: string;
    provider: string;
    providerSubscriptionId: string;
}

export interface CentralUserInfo {
    sub: string;
    email: string;
    name: string;
    packages: CentralPackage[];
}
