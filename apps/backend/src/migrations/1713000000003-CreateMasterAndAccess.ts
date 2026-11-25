import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateMasterAndAccess1713000000003 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS master_tables (
        master_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        project_id UUID NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
        columns JSONB NOT NULL DEFAULT '[]'::jsonb,
        joins JSONB NOT NULL DEFAULT '[]'::jsonb,
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_master_tables_project_id ON master_tables(project_id)
    `);

    // One active master table per project (NQ-P3 FR-NQP3-001)
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_master_tables_active_project
      ON master_tables(project_id) WHERE status = 'active'
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS master_rows (
        master_row_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        master_id UUID NOT NULL REFERENCES master_tables(master_id) ON DELETE CASCADE,
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_master_rows_master_id ON master_rows(master_id)
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS project_users (
        project_user_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        project_id UUID NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
        user_id UUID NOT NULL,
        role VARCHAR(20) NOT NULL DEFAULT 'project_user',
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_project_users_project_user UNIQUE (project_id, user_id)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_project_users_project_id ON project_users(project_id)
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS user_row_access (
        access_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        master_row_id UUID NOT NULL REFERENCES master_rows(master_row_id) ON DELETE CASCADE,
        user_id UUID NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_user_row_access_row_user UNIQUE (master_row_id, user_id)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_user_row_access_user_id ON user_row_access(user_id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_user_row_access_user_id`);
    await queryRunner.query(`DROP TABLE IF EXISTS user_row_access`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_project_users_project_id`);
    await queryRunner.query(`DROP TABLE IF EXISTS project_users`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_master_rows_master_id`);
    await queryRunner.query(`DROP TABLE IF EXISTS master_rows`);
    await queryRunner.query(`DROP INDEX IF EXISTS uq_master_tables_active_project`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_master_tables_project_id`);
    await queryRunner.query(`DROP TABLE IF EXISTS master_tables`);
  }
}
