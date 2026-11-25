import { Connection, EntityManager } from 'typeorm';
import { Row } from './entities/row.entity';
import { Table } from './entities/table.entity';
export declare class TablesRepository {
    private readonly connection;
    private readonly table_repository;
    private readonly row_repository;
    constructor(connection: Connection);
    createTable(projectId: string, name: string, columns: any[], manager?: EntityManager): Promise<Table>;
    getTablesByProjectId(projectId: string): Promise<Table[]>;
    projectExists(projectId: string, orgId: string): Promise<boolean>;
    getTableById(projectId: string, tableId: string): Promise<Table | null>;
    transaction<T>(work: (manager: EntityManager) => Promise<T>): Promise<T>;
    getTableByIdForUpdate(projectId: string, tableId: string, manager: EntityManager): Promise<Table | null>;
    findActiveTableByName(projectId: string, name: string, excludeTableId?: string): Promise<Table | null>;
    updateTableName(tableId: string, newName: string): Promise<void>;
    updateTableColumns(tableId: string, columns: any[], manager?: EntityManager): Promise<void>;
    deleteTable(tableId: string): Promise<void>;
    insertTableRows(tableId: string, rows: {
        data: Record<string, any>;
    }[], manager?: EntityManager): Promise<void>;
    deleteTableRows(tableId: string, manager?: EntityManager): Promise<void>;
    getTableRows(tableId: string, manager?: EntityManager): Promise<Row[]>;
    getRowCountsForTables(tableIds: string[]): Promise<Map<string, number>>;
    getRowCountForTable(tableId: string, manager?: EntityManager): Promise<number>;
    isTableReferencedInMasterTable(projectId: string, tableId: string): Promise<boolean>;
    private tables;
    private rows;
}
