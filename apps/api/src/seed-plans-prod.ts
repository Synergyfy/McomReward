import * as dotenv from "dotenv";
import * as path from "path";
import { DataSource } from "typeorm";
import { Plan } from "./resources/plans/entities/plan.entity";
import { PlanVariant } from "./resources/plans/entities/plan-variant.entity";
import { PlanPrice } from "./resources/plans/entities/plan-price.entity";
import {
  PlanTierLevel,
  PlanTierLevelEnum,
} from "./resources/plans/entities/plan-tier-level.entity";
import { PlanSubscription } from "./resources/plans/entities/plan-subscription.entity";
import { PlanPayment } from "./resources/plans/entities/plan-payment.entity";

// Load environment from .env.prod
dotenv.config({
  path: path.resolve(__dirname, "..", ".env.prod"),
  override: true,
});

const dataSource = new DataSource({
  type: "postgres",
  port: +process.env.POSTGRES_PORT || 6543,
  username: process.env.POSTGRES_USERNAME || "postgres",
  password: process.env.POSTGRES_PASSWORD || "password",
  database: process.env.POSTGRES_NAME || "postgres",
  host: process.env.POSTGRES_HOST || "localhost",
  entities: [
    Plan,
    PlanVariant,
    PlanPrice,
    PlanTierLevel,
    PlanSubscription,
    PlanPayment,
    path.resolve(__dirname, "..") + "/src/**/*.entity{.ts,.js}",
  ],
  ssl: { rejectUnauthorized: false },
});

async function run() {
  console.log("Connecting to database:", process.env.POSTGRES_HOST);
  await dataSource.initialize();
  console.log("Connected successfully!");

  const queryRunner = dataSource.createQueryRunner();

  try {
    console.log("Clearing existing plans...");

    for (const sql of [
      `DELETE FROM "plan_prices"`,
      `DELETE FROM "plan_variants"`,
      `DELETE FROM "plans"`,
    ]) {
      await queryRunner.query(`
        DO $$ BEGIN
          ${sql};
        EXCEPTION WHEN undefined_table THEN
          -- table doesn't exist yet, skip
        END $$;
      `);
    }

    console.log("Ensuring PlanTierLevels exist...");
    const tierLevelRepo = dataSource.getRepository(PlanTierLevel);
    const existingLevels = await tierLevelRepo.find();

    let standardLvl = existingLevels.find(
      (l) => l.name === PlanTierLevelEnum.STANDARD,
    );
    if (!standardLvl) {
      standardLvl = await tierLevelRepo.save({
        name: PlanTierLevelEnum.STANDARD,
        sortOrder: 1,
        durationDays: 90,
        isCalendarYear: false,
      });
    }

    let proLvl = existingLevels.find((l) => l.name === PlanTierLevelEnum.PRO);
    if (!proLvl) {
      proLvl = await tierLevelRepo.save({
        name: PlanTierLevelEnum.PRO,
        sortOrder: 2,
        durationDays: 180,
        isCalendarYear: false,
      });
    }

    let proPlusLvl = existingLevels.find(
      (l) => l.name === PlanTierLevelEnum.PRO_PLUS,
    );
    if (!proPlusLvl) {
      proPlusLvl = await tierLevelRepo.save({
        name: PlanTierLevelEnum.PRO_PLUS,
        sortOrder: 3,
        durationDays: null,
        isCalendarYear: true,
      });
    }

    console.log("Seeding 3 production plans...");

    const planRepo = dataSource.getRepository(Plan);
    const variantRepo = dataSource.getRepository(PlanVariant);
    const priceRepo = dataSource.getRepository(PlanPrice);

    const featureFlagsBase = {
      canCreateCampaignFromScratch: true,
      canCreateRewardFromScratch: true,
      canEditAdminTemplates: false,
      hasAccessToAdvancedAnalytics: false,
      canUpdateReward: true,
      priorityInSearch: false,
      allowCustomBranding: false,
    };

    const definitions = [
      {
        name: "Starter Plan",
        slug: "starter-plan",
        description:
          "Essential digital loyalty and QR stamp card system for local merchants.",
        features: [
          "Up to 3 Active Campaigns",
          "Digital Stamp Cards & QR Scans",
          "Standard Points Engine",
          "Basic Customer Analytics",
          "Email Support",
        ],
        monthly: 29.0,
        quarterly: 79.0,
        annual: 290.0,
        quotas: {
          maxActiveCampaigns: 3,
          maxRewardsPerCampaign: 2,
          monthlyPointsAllowance: 1000,
          monthlyStampsAllowance: 500,
          maxTeamMembers: 2,
        },
        featureFlags: featureFlagsBase,
        tierLevel: standardLvl,
      },
      {
        name: "Growth Plan",
        slug: "growth-plan",
        description:
          "Advanced loyalty, custom rewards, CRM tools, and deeper analytics for growing businesses.",
        features: [
          "Up to 10 Active Campaigns",
          "Custom Loyalty Stamps, Gift Cards & Coupons",
          "Advanced Analytics & CRM Dashboard",
          "Matching Points & Cashback Engine",
          "Priority Support",
        ],
        monthly: 59.0,
        quarterly: 159.0,
        annual: 590.0,
        quotas: {
          maxActiveCampaigns: 10,
          maxRewardsPerCampaign: 5,
          monthlyPointsAllowance: 5000,
          monthlyStampsAllowance: 2500,
          maxTeamMembers: 5,
        },
        featureFlags: {
          ...featureFlagsBase,
          canEditAdminTemplates: true,
          hasAccessToAdvancedAnalytics: true,
          priorityInSearch: true,
          allowCustomBranding: true,
        },
        tierLevel: proLvl,
      },
      {
        name: "Enterprise Plan",
        slug: "enterprise-plan",
        description:
          "Unlimited campaigns, full CRM, multi-location support, and dedicated account manager.",
        features: [
          "Unlimited Active Campaigns & Rewards",
          "Full Multi-Tier Progression & Vault Access",
          "Enterprise CRM & Marketing Circle Integration",
          "Custom Storefront & Plaque Branding",
          "24/7 Dedicated Account Manager",
        ],
        monthly: 129.0,
        quarterly: 349.0,
        annual: 1290.0,
        quotas: {
          maxActiveCampaigns: -1,
          maxRewardsPerCampaign: -1,
          monthlyPointsAllowance: 25000,
          monthlyStampsAllowance: 15000,
          maxTeamMembers: 20,
        },
        featureFlags: {
          ...featureFlagsBase,
          canEditAdminTemplates: true,
          hasAccessToAdvancedAnalytics: true,
          priorityInSearch: true,
          allowCustomBranding: true,
        },
        tierLevel: proPlusLvl,
      },
    ];

    for (const def of definitions) {
      const plan = await planRepo.save({
        name: def.name,
        slug: def.slug,
        description: def.description,
        isActive: true,
      });

      const variant = await variantRepo.save({
        planId: plan.id,
        tierLevelId: def.tierLevel.id,
        configuration: {
          quotas: def.quotas,
          featureFlags: def.featureFlags,
        },
        features: def.features,
        isActive: true,
      });

      await priceRepo.save({
        planVariantId: variant.id,
        amount: def.monthly,
        currency: "GBP",
        isActive: true,
        effectiveFrom: new Date(),
      });

      console.log("✓ Seeded", def.name, "(ID:", plan.id, ")");
    }

    console.log("\n==========================================");
    console.log("All 3 plans successfully created in DB!");
    console.log("==========================================");
  } catch (error) {
    console.error("Error during plan seeding:", error);
  } finally {
    await queryRunner.release();
    await dataSource.destroy();
    console.log("Database connection closed.");
  }
}

run().catch((err) => {
  console.error("Unhandled error:", err);
  process.exit(1);
});
