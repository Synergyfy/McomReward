import { MigrationInterface, QueryRunner } from "typeorm";

export class AddAccessPassTargeting1770000000038
  implements MigrationInterface
{
  name = "AddAccessPassTargeting1770000000038";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "campaign_target_access_passes" (
        "campaignsId" uuid NOT NULL,
        "accessPassPlanId" uuid NOT NULL,
        CONSTRAINT "PK_campaign_target_access_passes" PRIMARY KEY ("campaignsId", "accessPassPlanId"),
        CONSTRAINT "FK_1708295da743d545c0edbfc7925" FOREIGN KEY ("campaignsId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_93e29a88089d8cdfc65406ea127" FOREIGN KEY ("accessPassPlanId") REFERENCES "access_pass_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_1708295da743d545c0edbfc792" ON "campaign_target_access_passes" ("campaignsId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_93e29a88089d8cdfc65406ea12" ON "campaign_target_access_passes" ("accessPassPlanId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "reward_access_passes" (
        "rewardId" uuid NOT NULL,
        "accessPassPlanId" uuid NOT NULL,
        CONSTRAINT "PK_reward_access_passes" PRIMARY KEY ("rewardId", "accessPassPlanId"),
        CONSTRAINT "FK_f77ed3e07d8ebbeed7ff1dc0e07" FOREIGN KEY ("rewardId") REFERENCES "reward"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_4f7b5bf610cfcc50180f0a9a3de" FOREIGN KEY ("accessPassPlanId") REFERENCES "access_pass_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_f77ed3e07d8ebbeed7ff1dc0e0" ON "reward_access_passes" ("rewardId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4f7b5bf610cfcc50180f0a9a3d" ON "reward_access_passes" ("accessPassPlanId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "point_package_access_passes" (
        "point_package_id" uuid NOT NULL,
        "accessPassPlanId" uuid NOT NULL,
        CONSTRAINT "PK_point_package_access_passes" PRIMARY KEY ("point_package_id", "accessPassPlanId"),
        CONSTRAINT "FK_953cf487d3adcc78a398056e2b6" FOREIGN KEY ("point_package_id") REFERENCES "point_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_8a0547c78a0381451e193b51c36" FOREIGN KEY ("accessPassPlanId") REFERENCES "access_pass_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_953cf487d3adcc78a398056e2b" ON "point_package_access_passes" ("point_package_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8a0547c78a0381451e193b51c3" ON "point_package_access_passes" ("accessPassPlanId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "stamp_package_access_passes" (
        "stamp_package_id" uuid NOT NULL,
        "accessPassPlanId" uuid NOT NULL,
        CONSTRAINT "PK_stamp_package_access_passes" PRIMARY KEY ("stamp_package_id", "accessPassPlanId"),
        CONSTRAINT "FK_5baa2be04cc28c86c14e6173304" FOREIGN KEY ("stamp_package_id") REFERENCES "stamp_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_7b3fe0b6b2b86df521caa8a40cf" FOREIGN KEY ("accessPassPlanId") REFERENCES "access_pass_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_5baa2be04cc28c86c14e617330" ON "stamp_package_access_passes" ("stamp_package_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7b3fe0b6b2b86df521caa8a40c" ON "stamp_package_access_passes" ("accessPassPlanId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "help_center_article_access_passes" (
        "helpCenterArticlesId" uuid NOT NULL,
        "accessPassPlanId" uuid NOT NULL,
        CONSTRAINT "PK_help_center_article_access_passes" PRIMARY KEY ("helpCenterArticlesId", "accessPassPlanId"),
        CONSTRAINT "FK_9cd4b699370ee69c195363bbd79" FOREIGN KEY ("helpCenterArticlesId") REFERENCES "help_center_articles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_1a83350e3d3292e6cc85d82179d" FOREIGN KEY ("accessPassPlanId") REFERENCES "access_pass_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_9cd4b699370ee69c195363bbd7" ON "help_center_article_access_passes" ("helpCenterArticlesId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1a83350e3d3292e6cc85d82179" ON "help_center_article_access_passes" ("accessPassPlanId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "training_video_access_passes" (
        "trainingVideosId" uuid NOT NULL,
        "accessPassPlanId" uuid NOT NULL,
        CONSTRAINT "PK_training_video_access_passes" PRIMARY KEY ("trainingVideosId", "accessPassPlanId"),
        CONSTRAINT "FK_d35cb6d659c6fae53efda9c3aa1" FOREIGN KEY ("trainingVideosId") REFERENCES "training_videos"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_9b5d543973d907e46d3f06f2b4b" FOREIGN KEY ("accessPassPlanId") REFERENCES "access_pass_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_d35cb6d659c6fae53efda9c3aa" ON "training_video_access_passes" ("trainingVideosId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9b5d543973d907e46d3f06f2b4" ON "training_video_access_passes" ("accessPassPlanId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "training_guide_access_passes" (
        "trainingGuidesId" uuid NOT NULL,
        "accessPassPlanId" uuid NOT NULL,
        CONSTRAINT "PK_training_guide_access_passes" PRIMARY KEY ("trainingGuidesId", "accessPassPlanId"),
        CONSTRAINT "FK_51d3f8dcaa7ebd41c2e036caefe" FOREIGN KEY ("trainingGuidesId") REFERENCES "training_guides"("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_ffd1b17086929de04418060178d" FOREIGN KEY ("accessPassPlanId") REFERENCES "access_pass_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_51d3f8dcaa7ebd41c2e036caef" ON "training_guide_access_passes" ("trainingGuidesId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ffd1b17086929de04418060178" ON "training_guide_access_passes" ("accessPassPlanId")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "training_guide_access_passes"`);
    await queryRunner.query(`DROP TABLE "training_video_access_passes"`);
    await queryRunner.query(`DROP TABLE "help_center_article_access_passes"`);
    await queryRunner.query(`DROP TABLE "stamp_package_access_passes"`);
    await queryRunner.query(`DROP TABLE "point_package_access_passes"`);
    await queryRunner.query(`DROP TABLE "reward_access_passes"`);
    await queryRunner.query(`DROP TABLE "campaign_target_access_passes"`);
  }
}
