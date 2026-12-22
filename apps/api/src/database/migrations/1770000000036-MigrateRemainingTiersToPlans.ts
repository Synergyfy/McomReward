import { MigrationInterface, QueryRunner } from "typeorm";

export class MigrateRemainingTiersToPlans1770000000036
  implements MigrationInterface
{
  name = "MigrateRemainingTiersToPlans1770000000036";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── Reward → Plan ──────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "reward_plans_plan" (
        "rewardId" uuid NOT NULL,
        "planId" uuid NOT NULL,
        CONSTRAINT "PK_reward_plans_plan" PRIMARY KEY ("rewardId", "planId"),
        CONSTRAINT "FK_ad72c4b74e5600ddec96e383368" FOREIGN KEY ("rewardId") REFERENCES "reward"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_0f4a8c6694e817553b3f75cf00c" FOREIGN KEY ("planId") REFERENCES "plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_ad72c4b74e5600ddec96e38336" ON "reward_plans_plan" ("rewardId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0f4a8c6694e817553b3f75cf00" ON "reward_plans_plan" ("planId")`,
    );
    await queryRunner.query(`
      INSERT INTO "reward_plans_plan" ("rewardId", "planId")
      SELECT DISTINCT rtt."rewardId", p.id
      FROM "reward_tiers_tier" rtt
      JOIN "tier" t ON t.id = rtt."tierId"
      JOIN "plans" p ON LOWER(p.name) = LOWER(t.name)
      ON CONFLICT DO NOTHING
    `);
    await queryRunner.query(`DROP TABLE "reward_tiers_tier"`);

    // ── Point package → Plan ───────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "point_package_plans" (
        "point_package_id" uuid NOT NULL,
        "plan_id" uuid NOT NULL,
        CONSTRAINT "PK_point_package_plans" PRIMARY KEY ("point_package_id", "plan_id"),
        CONSTRAINT "FK_47f70c80d9adfc61c58f894482a" FOREIGN KEY ("point_package_id") REFERENCES "point_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_c5c6cf1405109f7f33f7be2e33f" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_47f70c80d9adfc61c58f894482" ON "point_package_plans" ("point_package_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c5c6cf1405109f7f33f7be2e33" ON "point_package_plans" ("plan_id")`,
    );
    await queryRunner.query(`
      INSERT INTO "point_package_plans" ("point_package_id", "plan_id")
      SELECT DISTINCT ppt."point_package_id", p.id
      FROM "point_package_tiers" ppt
      JOIN "tier" t ON t.id = ppt."tier_id"
      JOIN "plans" p ON LOWER(p.name) = LOWER(t.name)
      ON CONFLICT DO NOTHING
    `);
    await queryRunner.query(`DROP TABLE "point_package_tiers"`);

    // ── Stamp package → Plan ───────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "stamp_package_plans" (
        "stamp_package_id" uuid NOT NULL,
        "plan_id" uuid NOT NULL,
        CONSTRAINT "PK_stamp_package_plans" PRIMARY KEY ("stamp_package_id", "plan_id"),
        CONSTRAINT "FK_b8f56f8afd8be95b28fe8f8fad8" FOREIGN KEY ("stamp_package_id") REFERENCES "stamp_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_9c71e5445ee47a8ac411a47ba42" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_b8f56f8afd8be95b28fe8f8fad" ON "stamp_package_plans" ("stamp_package_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9c71e5445ee47a8ac411a47ba4" ON "stamp_package_plans" ("plan_id")`,
    );
    await queryRunner.query(`
      INSERT INTO "stamp_package_plans" ("stamp_package_id", "plan_id")
      SELECT DISTINCT spt."stamp_package_id", p.id
      FROM "stamp_package_tiers" spt
      JOIN "tier" t ON t.id = spt."tier_id"
      JOIN "plans" p ON LOWER(p.name) = LOWER(t.name)
      ON CONFLICT DO NOTHING
    `);
    await queryRunner.query(`DROP TABLE "stamp_package_tiers"`);

    // ── Training support → Plan ────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "help_center_article_plans" (
        "helpCenterArticlesId" uuid NOT NULL,
        "planId" uuid NOT NULL,
        CONSTRAINT "PK_help_center_article_plans" PRIMARY KEY ("helpCenterArticlesId", "planId"),
        CONSTRAINT "FK_395e5d7df59a9f20938d12aa202" FOREIGN KEY ("helpCenterArticlesId") REFERENCES "help_center_articles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_2cf4ccfb04467eaa72d6f668f7a" FOREIGN KEY ("planId") REFERENCES "plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_395e5d7df59a9f20938d12aa20" ON "help_center_article_plans" ("helpCenterArticlesId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2cf4ccfb04467eaa72d6f668f7" ON "help_center_article_plans" ("planId")`,
    );
    await queryRunner.query(`
      INSERT INTO "help_center_article_plans" ("helpCenterArticlesId", "planId")
      SELECT DISTINCT hcat."helpCenterArticlesId", p.id
      FROM "help_center_article_tiers" hcat
      JOIN "tier" t ON t.id = hcat."tierId"
      JOIN "plans" p ON LOWER(p.name) = LOWER(t.name)
      ON CONFLICT DO NOTHING
    `);
    await queryRunner.query(`DROP TABLE "help_center_article_tiers"`);

    await queryRunner.query(`
      CREATE TABLE "training_video_plans" (
        "trainingVideosId" uuid NOT NULL,
        "planId" uuid NOT NULL,
        CONSTRAINT "PK_training_video_plans" PRIMARY KEY ("trainingVideosId", "planId"),
        CONSTRAINT "FK_c077713018446d2e5f65f2ba6d9" FOREIGN KEY ("trainingVideosId") REFERENCES "training_videos"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_1662cc1b6e9bbe4e4919b0b0bf2" FOREIGN KEY ("planId") REFERENCES "plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_c077713018446d2e5f65f2ba6d" ON "training_video_plans" ("trainingVideosId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1662cc1b6e9bbe4e4919b0b0bf" ON "training_video_plans" ("planId")`,
    );
    await queryRunner.query(`
      INSERT INTO "training_video_plans" ("trainingVideosId", "planId")
      SELECT DISTINCT tvt."trainingVideosId", p.id
      FROM "training_video_tiers" tvt
      JOIN "tier" t ON t.id = tvt."tierId"
      JOIN "plans" p ON LOWER(p.name) = LOWER(t.name)
      ON CONFLICT DO NOTHING
    `);
    await queryRunner.query(`DROP TABLE "training_video_tiers"`);

    await queryRunner.query(
      `ALTER TABLE "training_guides" RENAME COLUMN "target_tier_id" TO "target_plan_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "training_guides" DROP CONSTRAINT "FK_2208bac58d0f02c5925f2cd1f69"`,
    );
    await queryRunner.query(`
      UPDATE "training_guides" tg
      SET "target_plan_id" = p.id
      FROM "tier" t
      JOIN "plans" p ON LOWER(p.name) = LOWER(t.name)
      WHERE tg."target_plan_id" = t.id
    `);
    // Drop references that could not be mapped to a plan.
    await queryRunner.query(`
      UPDATE "training_guides" tg
      SET "target_plan_id" = NULL
      WHERE tg."target_plan_id" IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM "plans" p WHERE p.id = tg."target_plan_id")
    `);
    await queryRunner.query(
      `ALTER TABLE "training_guides" ADD CONSTRAINT "FK_e0a0fbe744086570525779954fd" FOREIGN KEY ("target_plan_id") REFERENCES "plans"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );

    // ── Drop legacy tier + season backend tables ───────────────────────────
    await queryRunner.query(`DROP TABLE "tier_history"`);
    await queryRunner.query(`DROP TABLE "tier"`);
    await queryRunner.query(`DROP TABLE "season"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."tier_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."tier_status_enum"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."tier_history_status_enum"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Recreate minimal legacy structures. Data cannot be fully restored.
    await queryRunner.query(
      `CREATE TYPE "public"."tier_status_enum" AS ENUM('published', 'draft')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."tier_history_status_enum" AS ENUM('published', 'draft')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."tier_type_enum" AS ENUM('standard', 'seasonal', 'trial')`,
    );
    await queryRunner.query(
      `CREATE TABLE "season" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, "name" character varying NOT NULL, "startDate" TIMESTAMP NOT NULL, "endDate" TIMESTAMP NOT NULL, "description" text, "textColor" character varying, "bgColor" character varying, "borderColor" character varying, CONSTRAINT "PK_8ac0d081dbdb7ab02d166bcda9f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "tier" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, "name" character varying NOT NULL, "description" character varying, "is_default" boolean NOT NULL DEFAULT false, "type" "public"."tier_type_enum" NOT NULL DEFAULT 'standard', "color_code" character varying, "fixed_price" numeric(10,2) DEFAULT '0', "monthly_price" numeric(10,2) NOT NULL DEFAULT '0', "annual_price" numeric(10,2) NOT NULL DEFAULT '0', "quarterly_price" numeric(10,2) NOT NULL DEFAULT '0', "features" text NOT NULL, "status" "public"."tier_status_enum" NOT NULL DEFAULT 'draft', "stripe_monthly_price_id" character varying, "stripe_quarterly_price_id" character varying, "stripe_annual_price_id" character varying, "paypal_monthly_plan_id" character varying, "paypal_quarterly_plan_id" character varying, "paypal_annual_plan_id" character varying, "qrCodeCount" integer NOT NULL DEFAULT 0, "configuration" jsonb, "season_id" uuid, CONSTRAINT "PK_6f1b3f0b4c8a1e2d3f4a5b6c7d8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "tier_history" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, "name" character varying NOT NULL, "monthly_price" numeric(10,2) NOT NULL DEFAULT '0', "annual_price" numeric(10,2) NOT NULL DEFAULT '0', "quarterly_price" numeric(10,2) NOT NULL DEFAULT '0', "features" text NOT NULL, "status" "public"."tier_history_status_enum" NOT NULL, "tierId" uuid NOT NULL, "adminId" uuid, CONSTRAINT "PK_tier_history" PRIMARY KEY ("id"))`,
    );

    await queryRunner.query(`
      INSERT INTO "tier" ("id", "name", "monthly_price", "quarterly_price", "annual_price", "features", "status", "configuration")
      SELECT p.id, p.name, 0, 0, 0, '', 'published', '{}'::jsonb FROM "plans" p
      ON CONFLICT DO NOTHING
    `);

    await queryRunner.query(`
      CREATE TABLE "reward_tiers_tier" (
        "rewardId" uuid NOT NULL,
        "tierId" uuid NOT NULL,
        CONSTRAINT "PK_reward_tiers_tier" PRIMARY KEY ("rewardId", "tierId"),
        CONSTRAINT "FK_reward_tiers_tier_reward" FOREIGN KEY ("rewardId") REFERENCES "reward"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_reward_tiers_tier_tier" FOREIGN KEY ("tierId") REFERENCES "tier"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(`
      INSERT INTO "reward_tiers_tier" ("rewardId", "tierId")
      SELECT DISTINCT rpp."rewardId", t.id
      FROM "reward_plans_plan" rpp
      JOIN "plans" p ON p.id = rpp."planId"
      JOIN "tier" t ON LOWER(t.name) = LOWER(p.name)
      ON CONFLICT DO NOTHING
    `);
    await queryRunner.query(`DROP TABLE "reward_plans_plan"`);

    await queryRunner.query(`
      CREATE TABLE "point_package_tiers" (
        "point_package_id" uuid NOT NULL,
        "tier_id" uuid NOT NULL,
        CONSTRAINT "PK_point_package_tiers" PRIMARY KEY ("point_package_id", "tier_id"),
        CONSTRAINT "FK_point_package_tiers_package" FOREIGN KEY ("point_package_id") REFERENCES "point_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_point_package_tiers_tier" FOREIGN KEY ("tier_id") REFERENCES "tier"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(`
      INSERT INTO "point_package_tiers" ("point_package_id", "tier_id")
      SELECT DISTINCT ppp."point_package_id", t.id
      FROM "point_package_plans" ppp
      JOIN "plans" p ON p.id = ppp."plan_id"
      JOIN "tier" t ON LOWER(t.name) = LOWER(p.name)
      ON CONFLICT DO NOTHING
    `);
    await queryRunner.query(`DROP TABLE "point_package_plans"`);

    await queryRunner.query(`
      CREATE TABLE "stamp_package_tiers" (
        "stamp_package_id" uuid NOT NULL,
        "tier_id" uuid NOT NULL,
        CONSTRAINT "PK_stamp_package_tiers" PRIMARY KEY ("stamp_package_id", "tier_id"),
        CONSTRAINT "FK_stamp_package_tiers_package" FOREIGN KEY ("stamp_package_id") REFERENCES "stamp_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_stamp_package_tiers_tier" FOREIGN KEY ("tier_id") REFERENCES "tier"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(`
      INSERT INTO "stamp_package_tiers" ("stamp_package_id", "tier_id")
      SELECT DISTINCT spp."stamp_package_id", t.id
      FROM "stamp_package_plans" spp
      JOIN "plans" p ON p.id = spp."plan_id"
      JOIN "tier" t ON LOWER(t.name) = LOWER(p.name)
      ON CONFLICT DO NOTHING
    `);
    await queryRunner.query(`DROP TABLE "stamp_package_plans"`);

    await queryRunner.query(`
      CREATE TABLE "help_center_article_tiers" (
        "helpCenterArticlesId" uuid NOT NULL,
        "tierId" uuid NOT NULL,
        CONSTRAINT "PK_help_center_article_tiers" PRIMARY KEY ("helpCenterArticlesId", "tierId"),
        CONSTRAINT "FK_help_center_article_tiers_article" FOREIGN KEY ("helpCenterArticlesId") REFERENCES "help_center_articles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_help_center_article_tiers_tier" FOREIGN KEY ("tierId") REFERENCES "tier"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(`
      INSERT INTO "help_center_article_tiers" ("helpCenterArticlesId", "tierId")
      SELECT DISTINCT hcap."helpCenterArticlesId", t.id
      FROM "help_center_article_plans" hcap
      JOIN "plans" p ON p.id = hcap."planId"
      JOIN "tier" t ON LOWER(t.name) = LOWER(p.name)
      ON CONFLICT DO NOTHING
    `);
    await queryRunner.query(`DROP TABLE "help_center_article_plans"`);

    await queryRunner.query(`
      CREATE TABLE "training_video_tiers" (
        "trainingVideosId" uuid NOT NULL,
        "tierId" uuid NOT NULL,
        CONSTRAINT "PK_training_video_tiers" PRIMARY KEY ("trainingVideosId", "tierId"),
        CONSTRAINT "FK_training_video_tiers_video" FOREIGN KEY ("trainingVideosId") REFERENCES "training_videos"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_training_video_tiers_tier" FOREIGN KEY ("tierId") REFERENCES "tier"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(`
      INSERT INTO "training_video_tiers" ("trainingVideosId", "tierId")
      SELECT DISTINCT tvp."trainingVideosId", t.id
      FROM "training_video_plans" tvp
      JOIN "plans" p ON p.id = tvp."planId"
      JOIN "tier" t ON LOWER(t.name) = LOWER(p.name)
      ON CONFLICT DO NOTHING
    `);
    await queryRunner.query(`DROP TABLE "training_video_plans"`);

    await queryRunner.query(
      `ALTER TABLE "training_guides" DROP CONSTRAINT "FK_e0a0fbe744086570525779954fd"`,
    );
    await queryRunner.query(
      `ALTER TABLE "training_guides" RENAME COLUMN "target_plan_id" TO "target_tier_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "training_guides" ADD CONSTRAINT "FK_2208bac58d0f02c5925f2cd1f69" FOREIGN KEY ("target_tier_id") REFERENCES "tier"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }
}
