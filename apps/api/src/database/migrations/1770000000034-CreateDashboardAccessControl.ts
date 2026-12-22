import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateDashboardAccessControl1770000000034
  implements MigrationInterface
{
  name = "CreateDashboardAccessControl1770000000034";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "dashboard_access_control" (
        "id" character varying(64) NOT NULL DEFAULT 'global',
        "version" integer NOT NULL DEFAULT 0,
        "updated_by" character varying,
        "updated_by_name" character varying,
        "updated_by_email" character varying,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_dashboard_access_control" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      INSERT INTO "dashboard_access_control" ("id", "version")
      VALUES ('global', 0)
      ON CONFLICT ("id") DO NOTHING
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "dashboard_access_states" (
        "surface" character varying(32) NOT NULL,
        "entity_type" character varying(16) NOT NULL,
        "entity_key" character varying(160) NOT NULL,
        "enabled" boolean NOT NULL DEFAULT true,
        "updated_by" character varying,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_dashboard_access_states" PRIMARY KEY ("surface", "entity_type", "entity_key")
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "dashboard_access_audit_logs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "version" integer NOT NULL,
        "actor_id" character varying,
        "actor_name" character varying,
        "actor_email" character varying,
        "catalog_version" character varying NOT NULL,
        "raw_changes" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "effective_summary" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_dashboard_access_audit_logs" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_dashboard_access_audit_logs_version"
      ON "dashboard_access_audit_logs" ("version" DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_dashboard_access_audit_logs_created_at"
      ON "dashboard_access_audit_logs" ("created_at" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_dashboard_access_audit_logs_created_at"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_dashboard_access_audit_logs_version"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "dashboard_access_audit_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "dashboard_access_states"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "dashboard_access_control"`);
  }
}
