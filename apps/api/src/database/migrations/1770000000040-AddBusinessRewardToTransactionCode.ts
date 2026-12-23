import { MigrationInterface, QueryRunner } from "typeorm";

export class AddBusinessRewardToTransactionCode1770000000040
  implements MigrationInterface
{
  name = "AddBusinessRewardToTransactionCode1770000000040";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transaction_codes" ADD COLUMN IF NOT EXISTS "business_reward_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "transaction_codes" DROP CONSTRAINT IF EXISTS "FK_transaction_codes_business_reward"`,
    );
    await queryRunner.query(
      `ALTER TABLE "transaction_codes" ADD CONSTRAINT "FK_transaction_codes_business_reward" FOREIGN KEY ("business_reward_id") REFERENCES "business_reward"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transaction_codes" DROP CONSTRAINT IF EXISTS "FK_transaction_codes_business_reward"`,
    );
    await queryRunner.query(
      `ALTER TABLE "transaction_codes" DROP COLUMN IF EXISTS "business_reward_id"`,
    );
  }
}
