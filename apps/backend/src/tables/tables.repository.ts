import { Injectable } from '@nestjs/common';
import { Connection, EntityManager, Repository } from 'typeorm';
import { Row } from './entities/row.entity';
import { Table } from './entities/table.entity'
import { Project } from '../projects/entities/project.entity';
import { masterTableReferences } from '../projects/publish-conditions';

@Injectable()
export class TablesRepository {
  private readonly table_repository: Repository<Table>;
  private readonly row_repository: Repository<Row>;

  constructor(private readonly connection: Connection){
    this.table_repository = this.connection.getRepository(Table);
    this.row_repository = this.connection.getRepository(Row)
  }

  async createTable(projectId: string, name: string, columns: any[], manager?: EntityManager): Promise<Table> {
    const repository = this.tables(manager);
    const table = repository.create({
      project_id: projectId,
      name,
      columns,
    })
    return repository.save(table);
  }

  async getTablesByProjectId(projectId: string): Promise<Table[]> {
    return this.table_repository.find({
      where: {
        project_id: projectId, 
        status: 'active'
      },
      order: {created_at: 'DESC'}
    });
  }

  async projectExists(projectId: string, orgId: string): Promise<boolean> {
    const count = await this.connection.getRepository(Project).count({
      where: { project_id: projectId, org_id: orgId },
    });
    return count > 0;
  }

  async getTableById(projectId: string, tableId: string): Promise<Table | null> {
    return this.table_repository.findOne({
      where: {
        table_id: tableId,
        project_id: projectId,
        status: 'active'
      }
    })
  }

  async transaction<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.connection.transaction(work);
  }

  // Loads the active table with SELECT ... FOR UPDATE so column changes serialise (ADR-009)
  async getTableByIdForUpdate(projectId: string, tableId: string, manager: EntityManager): Promise<Table | null> {
    return manager.getRepository(Table).findOne({
      where: { table_id: tableId, project_id: projectId, status: 'active' },
      lock: { mode: 'pessimistic_write' },
    });
  }

  // Active table in the project whose trimmed name matches ignoring case, other than excludeTableId
  async findActiveTableByName(projectId: string, name: string, excludeTableId?: string): Promise<Table | null> {
    const query = this.table_repository
      .createQueryBuilder('t')
      .where('t.project_id = :projectId', { projectId })
      .andWhere(`t.status = 'active'`)
      .andWhere('LOWER(TRIM(t.name)) = LOWER(:name)', { name: name.trim() });
    if (excludeTableId) {
      query.andWhere('t.table_id <> :excludeTableId', { excludeTableId });
    }
    return query.getOne();
  }

  async updateTableName(tableId: string, newName: string): Promise<void> {
    await this.table_repository.update(
      { table_id: tableId },
      { name: newName, updated_at: new Date() }
    );
  }

  async updateTableColumns(tableId: string, columns: any[], manager?: EntityManager): Promise<void> {
    await this.tables(manager).update(
      { table_id: tableId },
      { columns: columns, updated_at: new Date() }
    );
  }

  async deleteTable(tableId: string): Promise<void> {
    await this.table_repository.update(
      { table_id: tableId },
      { status: 'deleted', updated_at: new Date() }
    );
    await this.deleteTableRows(tableId);  
  }

  async insertTableRows(tableId: string, rows: {data: Record<string, any>}[], manager?: EntityManager): Promise<void> {
    if (rows.length === 0) return;

    for (const row of rows) {
      await this.rows(manager).save({
        table_id: tableId,
        data: row.data,
        status: 'active',
      });
    }
  }

  async deleteTableRows(tableId: string, manager?: EntityManager): Promise<void> {
    await this.rows(manager).update(
      { table_id: tableId },
      { status: 'deleted', updated_at: new Date() }
    );
  }

  async getTableRows(tableId: string, manager?: EntityManager): Promise<Row[]> {
    return await this.rows(manager).find({
      where: {
        table_id: tableId,
        status: 'active'
      }
    })
  }

  async getRowCountsForTables(tableIds: string[]): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    if (tableIds.length === 0) return counts;
    const result: { table_id: string; count: number }[] = await this.row_repository
      .createQueryBuilder('r')
      .select('r.table_id', 'table_id')
      .addSelect('COUNT(*)::int', 'count')
      .where('r.table_id IN (:...tableIds)', { tableIds })
      .andWhere(`r.status = 'active'`)
      .groupBy('r.table_id')
      .getRawMany();
    result.forEach((row) => counts.set(row.table_id, Number(row.count)));
    return counts;
  }

  async getRowCountForTable(tableId: string, manager?: EntityManager): Promise<number> {
    return await this.rows(manager).count({
      where: {
        table_id: tableId,
        status: 'active'
      }
    });
  }

  async isTableReferencedInMasterTable(projectId: string, tableId: string): Promise<boolean> {
    const rows: { columns: unknown; joins: unknown }[] = await this.connection.query(
      `SELECT columns, joins FROM master_tables WHERE project_id = $1 AND status = 'active'`,
      [projectId]
    );
    return rows.some((row) => masterTableReferences(row.columns, row.joins, tableId));
  }

  private tables(manager?: EntityManager): Repository<Table> {
    return manager ? manager.getRepository(Table) : this.table_repository;
  }

  private rows(manager?: EntityManager): Repository<Row> {
    return manager ? manager.getRepository(Row) : this.row_repository;
  }
}
