/// <reference types="node" />
/// <reference types="node" />
import { TablesRepository } from './tables.repository';
import { Table, TableRow } from './types';
export declare class TablesService {
    private readonly tablesRepository;
    private readonly logger;
    constructor(tablesRepository: TablesRepository);
    uploadTable(projectId: string, orgId: string, csvBuffer: Buffer, filename: string): Promise<Table>;
    getTables(projectId: string, orgId: string): Promise<Table[]>;
    getTableDetail(projectId: string, orgId: string, tableId: string): Promise<{
        table: Table;
        rows: TableRow[];
    }>;
    renameTable(projectId: string, orgId: string, tableId: string, newName: string): Promise<Table>;
    renameColumn(projectId: string, orgId: string, tableId: string, columnId: string, newName: string): Promise<{
        table: Table;
        rows: TableRow[];
    }>;
    deleteTable(projectId: string, orgId: string, tableId: string): Promise<void>;
    reuploadTable(projectId: string, orgId: string, tableId: string, csvBuffer: Buffer): Promise<{
        table: Table;
        rows: TableRow[];
    }>;
    private requireProject;
    private requireTable;
    private normaliseName;
    private assertTableNameFree;
    private withTableNameConflict;
    private parseCSV;
    private generateColumns;
    private inferColumnType;
    private mapRowToColumnIds;
}
