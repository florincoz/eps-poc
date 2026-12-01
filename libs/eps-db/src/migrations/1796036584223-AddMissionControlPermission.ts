import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMissionControlPermission1796036584223 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      WITH permission AS (
        INSERT INTO permissions (code, name) VALUES ('mission-control.manage', 'Run Mission Control simulations') RETURNING id
      )
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT roles.id, permission.id FROM roles CROSS JOIN permission WHERE roles.code = 'office-admin';
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM role_permissions
      WHERE permission_id IN (SELECT id FROM permissions WHERE code = 'mission-control.manage')`);
    await queryRunner.query("DELETE FROM permissions WHERE code = 'mission-control.manage'");
  }
}
