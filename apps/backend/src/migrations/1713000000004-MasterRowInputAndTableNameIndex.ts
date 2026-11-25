import { MigrationInterface, QueryRunner } from 'typeorm';

export class MasterRowInputAndTableNameIndex1713000000004 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // ADR-010: lookup and user_input values, keyed by master-table column_id
    await queryRunner.query(`
      ALTER TABLE master_rows
      ADD COLUMN IF NOT EXISTS input_data JSONB NOT NULL DEFAULT '{}'::jsonb
    `);

    // ADR-009: rename existing active duplicates (all but the earliest per project and
    // case-insensitive trimmed name) to {name}_{n}, picking the first n that clashes with nothing.
    await queryRunner.query(`
      DO $$
      DECLARE
        r RECORD;
        n INT;
        suffix TEXT;
        candidate TEXT;
      BEGIN
        FOR r IN
          SELECT d.table_id, d.project_id, btrim(d.name) AS base
          FROM (
            SELECT table_id, project_id, name, created_at,
              ROW_NUMBER() OVER (
                PARTITION BY project_id, lower(btrim(name))
                ORDER BY created_at, table_id
              ) AS rn
            FROM tables
            WHERE status = 'active'
          ) d
          WHERE d.rn > 1
          ORDER BY d.project_id, d.created_at, d.table_id
        LOOP
          n := 1;
          LOOP
            suffix := '_' || n;
            candidate := left(r.base, 255 - length(suffix)) || suffix;
            EXIT WHEN NOT EXISTS (
              SELECT 1 FROM tables
              WHERE project_id = r.project_id
                AND status = 'active'
                AND lower(btrim(name)) = lower(candidate)
            );
            n := n + 1;
          END LOOP;
          UPDATE tables SET name = candidate, updated_at = NOW() WHERE table_id = r.table_id;
        END LOOP;
      END $$;
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_tables_project_active_name
      ON tables(project_id, lower(btrim(name))) WHERE status = 'active'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // The duplicate-name renames made in up() are not reverted.
    await queryRunner.query(`DROP INDEX IF EXISTS uq_tables_project_active_name`);
    await queryRunner.query(`ALTER TABLE master_rows DROP COLUMN IF EXISTS input_data`);
  }
}
