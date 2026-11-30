import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialEpsSchema1796033881069 implements MigrationInterface {
  name = 'InitialEpsSchema1796033881069';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "customers" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "email" character varying(320) NOT NULL,
                "display_name" character varying(200) NOT NULL,
                "password_hash" character varying(300) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "session_version" integer NOT NULL DEFAULT '1',
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_8536b8b85c06969f84f0c098b03" UNIQUE ("email"),
                CONSTRAINT "ck_customers_session_version" CHECK ("session_version" > 0),
                CONSTRAINT "ck_customers_normalized_email" CHECK (
                    "email" <> ''
                    AND "email" = lower(btrim("email"))
                ),
                CONSTRAINT "PK_133ec679a801fab5e070f73d3ea" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."event_status" AS ENUM('draft', 'published', 'cancelled')
        `);
    await queryRunner.query(`
            CREATE TABLE "events" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "name" character varying(200) NOT NULL,
                "description" text,
                "starts_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "ends_at" TIMESTAMP WITH TIME ZONE,
                "time_zone" character varying(100) NOT NULL DEFAULT 'UTC',
                "venue_name" character varying(200),
                "address" character varying(300),
                "city" character varying(100),
                "postal_code" character varying(32),
                "country_code" character varying(2),
                "online_url" text,
                "capacity" integer,
                "status" "public"."event_status" NOT NULL DEFAULT 'draft',
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "ck_events_capacity" CHECK (
                    "capacity" IS NULL
                    OR "capacity" > 0
                ),
                CONSTRAINT "ck_events_date_range" CHECK (
                    "ends_at" IS NULL
                    OR "ends_at" > "starts_at"
                ),
                CONSTRAINT "PK_40731c7151fe4be3116e45ddf73" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_events_starts_at_id" ON "events" ("starts_at", "id")
        `);
    await queryRunner.query(`
            CREATE TABLE "users" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "email" character varying(320) NOT NULL,
                "display_name" character varying(200) NOT NULL,
                "password_hash" character varying(300) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "session_version" integer NOT NULL DEFAULT '1',
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"),
                CONSTRAINT "ck_users_session_version" CHECK ("session_version" > 0),
                CONSTRAINT "ck_users_normalized_email" CHECK (
                    "email" <> ''
                    AND "email" = lower(btrim("email"))
                ),
                CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."customer_event_action" AS ENUM('assigned', 'removed')
        `);
    await queryRunner.query(`
            CREATE TABLE "customer_events_history" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "customer_id" uuid NOT NULL,
                "event_id" uuid NOT NULL,
                "actor_user_id" uuid,
                "action" "public"."customer_event_action" NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_9f458d08b2dcfb3fda0b6ce4d7c" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_customer_events_history_event_created_at" ON "customer_events_history" ("event_id", "created_at")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_customer_events_history_customer_created_at" ON "customer_events_history" ("customer_id", "created_at")
        `);
    await queryRunner.query(`
            CREATE TABLE "customer_events" (
                "customer_id" uuid NOT NULL,
                "event_id" uuid NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_3793e0c03a3f379e5f74e9bdd47" PRIMARY KEY ("customer_id", "event_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_customer_events_event_id" ON "customer_events" ("event_id")
        `);
    await queryRunner.query(`
            CREATE TABLE "customer_login_history" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "email" character varying(320) NOT NULL,
                "succeeded" boolean NOT NULL,
                "ip_address" inet,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "customer_id" uuid,
                CONSTRAINT "ck_customer_login_history_successful_account" CHECK (
                    NOT "succeeded"
                    OR "customer_id" IS NOT NULL
                ),
                CONSTRAINT "PK_932a0683071e74d19c3bdec97ab" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_customer_login_history_email_created_at" ON "customer_login_history" ("email", "created_at")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_customer_login_history_customer_created_at" ON "customer_login_history" ("customer_id", "created_at")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."event_attendance_status" AS ENUM('attending', 'declined')
        `);
    await queryRunner.query(`
            CREATE TABLE "event_attendees" (
                "event_id" uuid NOT NULL,
                "customer_id" uuid NOT NULL,
                "status" "public"."event_attendance_status" NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_b5bb4fcb19258e1b7bd52d44bb5" PRIMARY KEY ("event_id", "customer_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_event_attendees_customer_event" ON "event_attendees" ("customer_id", "event_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_event_attendees_event_status" ON "event_attendees" ("event_id", "status")
        `);
    await queryRunner.query(`
            CREATE TABLE "event_images" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "event_id" uuid NOT NULL,
                "url" text NOT NULL,
                "alt_text" character varying(300),
                "sort_order" integer NOT NULL DEFAULT '0',
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "ck_event_images_sort_order" CHECK ("sort_order" >= 0),
                CONSTRAINT "PK_d299e61a16f81e963d8c97db02c" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_event_images_event_sort_order" ON "event_images" ("event_id", "sort_order")
        `);
    await queryRunner.query(`
            CREATE TABLE "event_likes" (
                "event_id" uuid NOT NULL,
                "customer_id" uuid NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_d596a7272faa588cee8a6949cff" PRIMARY KEY ("event_id", "customer_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_event_likes_customer_event" ON "event_likes" ("customer_id", "event_id")
        `);
    await queryRunner.query(`
            CREATE TABLE "permissions" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "code" character varying(80) NOT NULL,
                "name" character varying(200) NOT NULL,
                CONSTRAINT "UQ_8dad765629e83229da6feda1c1d" UNIQUE ("code"),
                CONSTRAINT "PK_920331560282b8bd21bb02290df" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "roles" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "code" character varying(80) NOT NULL,
                "name" character varying(200) NOT NULL,
                CONSTRAINT "UQ_f6d54f95c31b73fb1bdd8e91d0c" UNIQUE ("code"),
                CONSTRAINT "PK_c1433d71a4838793a49dcad46ab" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "role_permissions" (
                "role_id" uuid NOT NULL,
                "permission_id" uuid NOT NULL,
                CONSTRAINT "PK_25d24010f53bb80b78e412c9656" PRIMARY KEY ("role_id", "permission_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_role_permissions_permission_id" ON "role_permissions" ("permission_id")
        `);
    await queryRunner.query(`
            CREATE TABLE "user_login" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "email" character varying(320) NOT NULL,
                "succeeded" boolean NOT NULL,
                "ip_address" inet,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "user_id" uuid,
                CONSTRAINT "ck_user_login_successful_account" CHECK (
                    NOT "succeeded"
                    OR "user_id" IS NOT NULL
                ),
                CONSTRAINT "PK_dea1292c6882b56142e9d6f9a99" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_user_login_email_created_at" ON "user_login" ("email", "created_at")
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_user_login_user_created_at" ON "user_login" ("user_id", "created_at")
        `);
    await queryRunner.query(`
            CREATE TABLE "user_roles" (
                "user_id" uuid NOT NULL,
                "role_id" uuid NOT NULL,
                CONSTRAINT "PK_23ed6f04fe43066df08379fd034" PRIMARY KEY ("user_id", "role_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "idx_user_roles_role_id" ON "user_roles" ("role_id")
        `);
    await queryRunner.query(`
            ALTER TABLE "customer_events_history"
            ADD CONSTRAINT "FK_0e25e3d5930b67c5cdaae64ce39" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "customer_events_history"
            ADD CONSTRAINT "FK_1589df0a6f42184f65372ab0c55" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "customer_events_history"
            ADD CONSTRAINT "FK_13d1255472b2ec468710e0ff0d9" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "customer_events"
            ADD CONSTRAINT "FK_46ef4e869dd59f5c981fe3d33c0" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "customer_events"
            ADD CONSTRAINT "FK_8399fd62f2774a0c2730aebb56f" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "customer_login_history"
            ADD CONSTRAINT "FK_ed83e853be82cc4d2955f42aa70" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "event_attendees"
            ADD CONSTRAINT "FK_b5bb4fcb19258e1b7bd52d44bb5" FOREIGN KEY ("customer_id", "event_id") REFERENCES "customer_events"("customer_id", "event_id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "event_images"
            ADD CONSTRAINT "FK_3f568b3abb8e48a2321d41db3fa" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "event_likes"
            ADD CONSTRAINT "FK_d596a7272faa588cee8a6949cff" FOREIGN KEY ("customer_id", "event_id") REFERENCES "customer_events"("customer_id", "event_id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "role_permissions"
            ADD CONSTRAINT "FK_178199805b901ccd220ab7740ec" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "role_permissions"
            ADD CONSTRAINT "FK_17022daf3f885f7d35423e9971e" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "user_login"
            ADD CONSTRAINT "FK_3867141329f8f8ce448af93b4b5" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "user_roles"
            ADD CONSTRAINT "FK_87b8888186ca9769c960e926870" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "user_roles"
            ADD CONSTRAINT "FK_b23c65e50a758245a33ee35fda1" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            INSERT INTO "roles" ("code", "name") VALUES
                ('office-admin', 'Office administrator'),
                ('event-manager', 'Event manager')
        `);
    await queryRunner.query(`
            INSERT INTO "permissions" ("code", "name") VALUES
                ('events.read', 'View events'),
                ('events.manage', 'Manage events'),
                ('customers.read', 'View customers'),
                ('customers.manage', 'Manage customers and event assignments'),
                ('users.manage', 'Manage office users'),
                ('roles.manage', 'Manage office roles and permissions')
        `);
    await queryRunner.query(`
            INSERT INTO "role_permissions" ("role_id", "permission_id")
            SELECT "role"."id", "permission"."id"
            FROM "roles" AS "role"
            CROSS JOIN "permissions" AS "permission"
            WHERE "role"."code" = 'office-admin'
                OR (
                    "role"."code" = 'event-manager'
                    AND "permission"."code" IN (
                        'events.read', 'events.manage', 'customers.read', 'customers.manage'
                    )
                )
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "user_roles" DROP CONSTRAINT "FK_b23c65e50a758245a33ee35fda1"
        `);
    await queryRunner.query(`
            ALTER TABLE "user_roles" DROP CONSTRAINT "FK_87b8888186ca9769c960e926870"
        `);
    await queryRunner.query(`
            ALTER TABLE "user_login" DROP CONSTRAINT "FK_3867141329f8f8ce448af93b4b5"
        `);
    await queryRunner.query(`
            ALTER TABLE "role_permissions" DROP CONSTRAINT "FK_17022daf3f885f7d35423e9971e"
        `);
    await queryRunner.query(`
            ALTER TABLE "role_permissions" DROP CONSTRAINT "FK_178199805b901ccd220ab7740ec"
        `);
    await queryRunner.query(`
            ALTER TABLE "event_likes" DROP CONSTRAINT "FK_d596a7272faa588cee8a6949cff"
        `);
    await queryRunner.query(`
            ALTER TABLE "event_images" DROP CONSTRAINT "FK_3f568b3abb8e48a2321d41db3fa"
        `);
    await queryRunner.query(`
            ALTER TABLE "event_attendees" DROP CONSTRAINT "FK_b5bb4fcb19258e1b7bd52d44bb5"
        `);
    await queryRunner.query(`
            ALTER TABLE "customer_login_history" DROP CONSTRAINT "FK_ed83e853be82cc4d2955f42aa70"
        `);
    await queryRunner.query(`
            ALTER TABLE "customer_events" DROP CONSTRAINT "FK_8399fd62f2774a0c2730aebb56f"
        `);
    await queryRunner.query(`
            ALTER TABLE "customer_events" DROP CONSTRAINT "FK_46ef4e869dd59f5c981fe3d33c0"
        `);
    await queryRunner.query(`
            ALTER TABLE "customer_events_history" DROP CONSTRAINT "FK_13d1255472b2ec468710e0ff0d9"
        `);
    await queryRunner.query(`
            ALTER TABLE "customer_events_history" DROP CONSTRAINT "FK_1589df0a6f42184f65372ab0c55"
        `);
    await queryRunner.query(`
            ALTER TABLE "customer_events_history" DROP CONSTRAINT "FK_0e25e3d5930b67c5cdaae64ce39"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_user_roles_role_id"
        `);
    await queryRunner.query(`
            DROP TABLE "user_roles"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_user_login_user_created_at"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_user_login_email_created_at"
        `);
    await queryRunner.query(`
            DROP TABLE "user_login"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_role_permissions_permission_id"
        `);
    await queryRunner.query(`
            DROP TABLE "role_permissions"
        `);
    await queryRunner.query(`
            DROP TABLE "roles"
        `);
    await queryRunner.query(`
            DROP TABLE "permissions"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_event_likes_customer_event"
        `);
    await queryRunner.query(`
            DROP TABLE "event_likes"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_event_images_event_sort_order"
        `);
    await queryRunner.query(`
            DROP TABLE "event_images"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_event_attendees_event_status"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_event_attendees_customer_event"
        `);
    await queryRunner.query(`
            DROP TABLE "event_attendees"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."event_attendance_status"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_customer_login_history_customer_created_at"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_customer_login_history_email_created_at"
        `);
    await queryRunner.query(`
            DROP TABLE "customer_login_history"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_customer_events_event_id"
        `);
    await queryRunner.query(`
            DROP TABLE "customer_events"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_customer_events_history_customer_created_at"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_customer_events_history_event_created_at"
        `);
    await queryRunner.query(`
            DROP TABLE "customer_events_history"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."customer_event_action"
        `);
    await queryRunner.query(`
            DROP TABLE "users"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."idx_events_starts_at_id"
        `);
    await queryRunner.query(`
            DROP TABLE "events"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."event_status"
        `);
    await queryRunner.query(`
            DROP TABLE "customers"
        `);
  }
}
