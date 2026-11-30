import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMerchantsAndEventApproval1796036048211 implements MigrationInterface {
  name = 'AddMerchantsAndEventApproval1796036048211';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "merchants" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "email" character varying(320) NOT NULL,
                "display_name" character varying(200) NOT NULL,
                "password_hash" character varying(300) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "session_version" integer NOT NULL DEFAULT '1',
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_7682193bcf281285d0a459c4b1e" UNIQUE ("email"),
                CONSTRAINT "ck_merchants_session_version" CHECK ("session_version" > 0),
                CONSTRAINT "ck_merchants_normalized_email" CHECK (
                    "email" <> ''
                    AND "email" = lower(btrim("email"))
                ),
                CONSTRAINT "PK_4fd312ef25f8e05ad47bfe7ed25" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "events"
            ADD "merchant_id" uuid
        `);
    await queryRunner.query(`
            ALTER TYPE "public"."event_status"
            ADD VALUE 'pending' AFTER 'draft'
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_events_merchant_starts_at_id" ON "events" ("merchant_id", "starts_at", "id")
        `);
    await queryRunner.query(`
            ALTER TABLE "events"
            ADD CONSTRAINT "fk_events_merchant_id" FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            WITH "new_permissions" AS (
                INSERT INTO "permissions" ("code", "name")
                VALUES ('events.remove', 'Remove events'), ('events.approve', 'Approve events')
                RETURNING "id"
            )
            INSERT INTO "role_permissions" ("role_id", "permission_id")
            SELECT "role"."id", "permission"."id"
            FROM "roles" AS "role"
            CROSS JOIN "new_permissions" AS "permission"
            WHERE "role"."code" = 'office-admin'
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DELETE FROM "permissions" WHERE "code" IN ('events.remove', 'events.approve')
        `);
    await queryRunner.query(`
            ALTER TABLE "events" DROP CONSTRAINT "fk_events_merchant_id"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_events_merchant_starts_at_id"
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."event_status_old" AS ENUM('draft', 'published', 'cancelled')
        `);
    await queryRunner.query(`
            UPDATE "events" SET "status" = 'draft' WHERE "status" = 'pending'
        `);
    await queryRunner.query(`
            ALTER TABLE "events" ALTER COLUMN "status" DROP DEFAULT
        `);
    await queryRunner.query(`
            ALTER TABLE "events"
            ALTER COLUMN "status" TYPE "public"."event_status_old" USING "status"::"text"::"public"."event_status_old"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."event_status"
        `);
    await queryRunner.query(`
            ALTER TYPE "public"."event_status_old"
            RENAME TO "event_status"
        `);
    await queryRunner.query(`
            ALTER TABLE "events" ALTER COLUMN "status" SET DEFAULT 'draft'
        `);
    await queryRunner.query(`
            ALTER TABLE "events" DROP COLUMN "merchant_id"
        `);
    await queryRunner.query(`
            DROP TABLE "merchants"
        `);
  }
}
