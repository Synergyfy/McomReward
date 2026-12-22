import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPlanVariantTargeting1770000000037
  implements MigrationInterface
{
  name = "AddPlanVariantTargeting1770000000037";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── Campaign → Plan Variants ───────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "campaign_target_plan_variants" (
        "campaignsId" uuid NOT NULL,
        "planVariantId" uuid NOT NULL,
        CONSTRAINT "PK_campaign_target_plan_variants" PRIMARY KEY ("campaignsId", "planVariantId"),
        CONSTRAINT "FK_68b93cc665d7cda204974b66aab" FOREIGN KEY ("campaignsId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_6c57d3a2954edf0d833fea9d016" FOREIGN KEY ("planVariantId") REFERENCES "plan_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_68b93cc665d7cda204974b66aa" ON "campaign_target_plan_variants" ("campaignsId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6c57d3a2954edf0d833fea9d01" ON "campaign_target_plan_variants" ("planVariantId")`,
    );
    await queryRunner.query(`
      INSERT INTO "campaign_target_plan_variants" ("campaignsId", "planVariantId")
      SELECT DISTINCT ctp."campaignsId", pv.id
      FROM "campaign_target_plans" ctp
      JOIN "plan_variants" pv ON pv.plan_id = ctp."planId"
      ON CONFLICT DO NOTHING
    `);

    // ── Reward → Plan Variants ─────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "reward_plan_variants" (
        "rewardId" uuid NOT NULL,
        "planVariantId" uuid NOT NULL,
        CONSTRAINT "PK_reward_plan_variants" PRIMARY KEY ("rewardId", "planVariantId"),
        CONSTRAINT "FK_5f0251f0647f0052e48cc5b71e9" FOREIGN KEY ("rewardId") REFERENCES "reward"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_6cc7b92b3c1cd1b5ab83c30abef" FOREIGN KEY ("planVariantId") REFERENCES "plan_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_5f0251f0647f0052e48cc5b71e" ON "reward_plan_variants" ("rewardId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6cc7b92b3c1cd1b5ab83c30abe" ON "reward_plan_variants" ("planVariantId")`,
    );
    await queryRunner.query(`
      INSERT INTO "reward_plan_variants" ("rewardId", "planVariantId")
      SELECT DISTINCT rpp."rewardId", pv.id
      FROM "reward_plans_plan" rpp
      JOIN "plan_variants" pv ON pv.plan_id = rpp."planId"
      ON CONFLICT DO NOTHING
    `);

    // ── Point Package → Plan Variants ──────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "point_package_plan_variants" (
        "point_package_id" uuid NOT NULL,
        "planVariantId" uuid NOT NULL,
        CONSTRAINT "PK_point_package_plan_variants" PRIMARY KEY ("point_package_id", "planVariantId"),
        CONSTRAINT "FK_8d87d1caadb85f1a0c007b29a5e" FOREIGN KEY ("point_package_id") REFERENCES "point_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_0bc1b1f884afc88b26e1abbb5d5" FOREIGN KEY ("planVariantId") REFERENCES "plan_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_8d87d1caadb85f1a0c007b29a5" ON "point_package_plan_variants" ("point_package_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0bc1b1f884afc88b26e1abbb5d" ON "point_package_plan_variants" ("planVariantId")`,
    );
    await queryRunner.query(`
      INSERT INTO "point_package_plan_variants" ("point_package_id", "planVariantId")
      SELECT DISTINCT ppp."point_package_id", pv.id
      FROM "point_package_plans" ppp
      JOIN "plan_variants" pv ON pv.plan_id = ppp."plan_id"
      ON CONFLICT DO NOTHING
    `);

    // ── Stamp Package → Plan Variants ──────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "stamp_package_plan_variants" (
        "stamp_package_id" uuid NOT NULL,
        "planVariantId" uuid NOT NULL,
        CONSTRAINT "PK_stamp_package_plan_variants" PRIMARY KEY ("stamp_package_id", "planVariantId"),
        CONSTRAINT "FK_7cc032eacddc361ead44179589f" FOREIGN KEY ("stamp_package_id") REFERENCES "stamp_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_7a0ba1033299a6f1a744bfae5b4" FOREIGN KEY ("planVariantId") REFERENCES "plan_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_7cc032eacddc361ead44179589" ON "stamp_package_plan_variants" ("stamp_package_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7a0ba1033299a6f1a744bfae5b" ON "stamp_package_plan_variants" ("planVariantId")`,
    );
    await queryRunner.query(`
      INSERT INTO "stamp_package_plan_variants" ("stamp_package_id", "planVariantId")
      SELECT DISTINCT spp."stamp_package_id", pv.id
      FROM "stamp_package_plans" spp
      JOIN "plan_variants" pv ON pv.plan_id = spp."plan_id"
      ON CONFLICT DO NOTHING
    `);

    // ── Help Center Article → Plan Variants ────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "help_center_article_plan_variants" (
        "helpCenterArticlesId" uuid NOT NULL,
        "planVariantId" uuid NOT NULL,
        CONSTRAINT "PK_help_center_article_plan_variants" PRIMARY KEY ("helpCenterArticlesId", "planVariantId"),
        CONSTRAINT "FK_3c7b1c78704aac47a09909f8454" FOREIGN KEY ("helpCenterArticlesId") REFERENCES "help_center_articles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_8eff7f92670dcf07b9e64a9196f" FOREIGN KEY ("planVariantId") REFERENCES "plan_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_3c7b1c78704aac47a09909f845" ON "help_center_article_plan_variants" ("helpCenterArticlesId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8eff7f92670dcf07b9e64a9196" ON "help_center_article_plan_variants" ("planVariantId")`,
    );
    await queryRunner.query(`
      INSERT INTO "help_center_article_plan_variants" ("helpCenterArticlesId", "planVariantId")
      SELECT DISTINCT hcap."helpCenterArticlesId", pv.id
      FROM "help_center_article_plans" hcap
      JOIN "plan_variants" pv ON pv.plan_id = hcap."planId"
      ON CONFLICT DO NOTHING
    `);

    // ── Training Video → Plan Variants ─────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "training_video_plan_variants" (
        "trainingVideosId" uuid NOT NULL,
        "planVariantId" uuid NOT NULL,
        CONSTRAINT "PK_training_video_plan_variants" PRIMARY KEY ("trainingVideosId", "planVariantId"),
        CONSTRAINT "FK_44a8b430ca09f5d49a90d26ccf7" FOREIGN KEY ("trainingVideosId") REFERENCES "training_videos"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_c9f335cb35b03bc1bd258ca9130" FOREIGN KEY ("planVariantId") REFERENCES "plan_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_44a8b430ca09f5d49a90d26ccf" ON "training_video_plan_variants" ("trainingVideosId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c9f335cb35b03bc1bd258ca913" ON "training_video_plan_variants" ("planVariantId")`,
    );
    await queryRunner.query(`
      INSERT INTO "training_video_plan_variants" ("trainingVideosId", "planVariantId")
      SELECT DISTINCT tvp."trainingVideosId", pv.id
      FROM "training_video_plans" tvp
      JOIN "plan_variants" pv ON pv.plan_id = tvp."planId"
      ON CONFLICT DO NOTHING
    `);

    // ── Training Guide → Plan Variants ─────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE "training_guide_plan_variants" (
        "trainingGuidesId" uuid NOT NULL,
        "planVariantId" uuid NOT NULL,
        CONSTRAINT "PK_training_guide_plan_variants" PRIMARY KEY ("trainingGuidesId", "planVariantId"),
        CONSTRAINT "FK_2230441dca4b05224a193719c61" FOREIGN KEY ("trainingGuidesId") REFERENCES "training_guides"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_9153a8b4af865cb0da17f920657" FOREIGN KEY ("planVariantId") REFERENCES "plan_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_2230441dca4b05224a193719c6" ON "training_guide_plan_variants" ("trainingGuidesId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9153a8b4af865cb0da17f92065" ON "training_guide_plan_variants" ("planVariantId")`,
    );
    await queryRunner.query(`
      INSERT INTO "training_guide_plan_variants" ("trainingGuidesId", "planVariantId")
      SELECT DISTINCT tg.id, pv.id
      FROM "training_guides" tg
      JOIN "plan_variants" pv ON pv.plan_id = tg."target_plan_id"
      ON CONFLICT DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "training_guide_plan_variants"`);
    await queryRunner.query(`DROP TABLE "training_video_plan_variants"`);
    await queryRunner.query(
      `DROP TABLE "help_center_article_plan_variants"`,
    );
    await queryRunner.query(`DROP TABLE "stamp_package_plan_variants"`);
    await queryRunner.query(`DROP TABLE "point_package_plan_variants"`);
    await queryRunner.query(`DROP TABLE "reward_plan_variants"`);
    await queryRunner.query(`DROP TABLE "campaign_target_plan_variants"`);
  }
}
