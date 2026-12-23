import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Adds the persisted sort rank used by custom plan ordering and backfills
 * existing plans in their current public order (oldest created first).
 */
export class AddPlanDisplayOrder1770000000039 implements MigrationInterface {
  name = "AddPlanDisplayOrder1770000000039";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "plans" ADD COLUMN IF NOT EXISTS "sort_order" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(`
      WITH ranked AS (
        SELECT "id", ROW_NUMBER() OVER (ORDER BY "created_at" ASC, "id" ASC) - 1 AS rank
        FROM "plans"
      )
      UPDATE "plans" plan
      SET "sort_order" = ranked.rank
      FROM ranked
      WHERE plan."id" = ranked."id"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "plans" DROP COLUMN IF EXISTS "sort_order"`,
    );
  }
}
