import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEventRender3d1796036584216 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE events
        ADD COLUMN render_3d_url varchar(2048),
        ADD COLUMN render_3d_quote_requested boolean NOT NULL DEFAULT false,
        ADD COLUMN render_3d_quote_brief text,
        ADD CONSTRAINT ck_events_render_3d_option CHECK (
          (render_3d_url IS NULL OR NOT render_3d_quote_requested)
          AND (render_3d_quote_requested OR render_3d_quote_brief IS NULL)
        )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE events
        DROP CONSTRAINT ck_events_render_3d_option,
        DROP COLUMN render_3d_quote_brief,
        DROP COLUMN render_3d_quote_requested,
        DROP COLUMN render_3d_url
    `);
  }
}
