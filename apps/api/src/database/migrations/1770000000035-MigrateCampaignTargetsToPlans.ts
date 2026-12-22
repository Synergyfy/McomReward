import { MigrationInterface, QueryRunner } from "typeorm";

export class MigrateCampaignTargetsToPlans1770000000035
  implements MigrationInterface
{
  name = "MigrateCampaignTargetsToPlans1770000000035";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "campaign_target_plans" (
        "campaignsId" uuid NOT NULL,
        "planId" uuid NOT NULL,
        CONSTRAINT "PK_campaign_target_plans" PRIMARY KEY ("campaignsId", "planId"),
        CONSTRAINT "FK_33954473515f1d49a01227dba0d" FOREIGN KEY ("campaignsId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_69dc6f0455a6edd5d5f16c11fda" FOREIGN KEY ("planId") REFERENCES "plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_33954473515f1d49a01227dba0" ON "campaign_target_plans" ("campaignsId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_69dc6f0455a6edd5d5f16c11fd" ON "campaign_target_plans" ("planId")`,
    );

    // Best-effort carry-over: map legacy target tiers to unified plans by name.
    await queryRunner.query(`
      INSERT INTO "campaign_target_plans" ("campaignsId", "planId")
      SELECT DISTINCT ctt."campaignsId", p.id
      FROM "campaign_target_tiers" ctt
      JOIN "tier" t ON t.id = ctt."tierId"
      JOIN "plans" p ON LOWER(p.name) = LOWER(t.name)
      ON CONFLICT DO NOTHING
    `);

    await queryRunner.query(`DROP TABLE "campaign_target_tiers"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "campaign_target_tiers" (
        "campaignsId" uuid NOT NULL,
        "tierId" uuid NOT NULL,
        CONSTRAINT "PK_b47fd6f439dbd32e70564c974ce" PRIMARY KEY ("campaignsId", "tierId"),
        CONSTRAINT "FK_2c9cba28556ff27c94f3a702650" FOREIGN KEY ("campaignsId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_3cb6e77a36aee16df2e621f2294" FOREIGN KEY ("tierId") REFERENCES "tier"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_2c9cba28556ff27c94f3a70265" ON "campaign_target_tiers" ("campaignsId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3cb6e77a36aee16df2e621f229" ON "campaign_target_tiers" ("tierId")`,
    );

    await queryRunner.query(`
      INSERT INTO "campaign_target_tiers" ("campaignsId", "tierId")
      SELECT DISTINCT ctp."campaignsId", t.id
      FROM "campaign_target_plans" ctp
      JOIN "plans" p ON p.id = ctp."planId"
      JOIN "tier" t ON LOWER(t.name) = LOWER(p.name)
      ON CONFLICT DO NOTHING
    `);

    await queryRunner.query(`DROP TABLE "campaign_target_plans"`);
  }
}
