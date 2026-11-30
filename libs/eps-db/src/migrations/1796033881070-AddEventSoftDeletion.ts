import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEventSoftDeletion1796033881070 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "events" ADD COLUMN "deleted_at" timestamptz');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "events" DROP COLUMN "deleted_at"');
  }
}
