import { Injectable, BadRequestException, ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import { TablesRepository } from './tables.repository';
import { TableColumn, Table, TableRow } from './types';
import { v4 as uuidv4 } from 'uuid';

const TABLE_NAME_INDEX = 'uq_tables_project_active_name';

@Injectable()
export class TablesService {
  private readonly logger = new Logger(TablesService.name);

  constructor(private readonly tablesRepository: TablesRepository) {}

  async uploadTable(projectId: string, orgId: string, csvBuffer: Buffer, filename: string): Promise<Table> {
    await this.requireProject(projectId, orgId);

    // Parse CSV
    const csvContent = csvBuffer.toString('utf-8');
    const { headers, rows } = this.parseCSV(csvContent);

    if (headers.length === 0) {
      throw new BadRequestException('CSV must have at least one column');
    }

    if (rows.length === 0) {
      throw new BadRequestException('CSV must have at least one row of data');
    }

    // Create table name from filename (remove .csv extension)
    const tableName = filename.replace(/\.csv$/i, '').trim() || 'Untitled Table';
    await this.assertTableNameFree(projectId, tableName);

    // Generate unique column names and infer types
    const columns = this.generateColumns(headers, rows);

    const tableRows: Omit<TableRow, 'row_id'>[] = rows.map(rowData => ({
      data: this.mapRowToColumnIds(columns, rowData),
    }));

    // Create the table and its rows in one transaction, so a failure leaves no partial table.
    // The unique index closes the race the name pre-check leaves open.
    return this.withTableNameConflict(tableName, () =>
      this.tablesRepository.transaction(async (manager) => {
        const table = await this.tablesRepository.createTable(projectId, tableName, columns, manager);
        await this.tablesRepository.insertTableRows(table.table_id, tableRows, manager);
        const row_count = await this.tablesRepository.getRowCountForTable(table.table_id, manager);
        return { ...table, row_count };
      })
    );
  }

  async getTables(projectId: string, orgId: string): Promise<Table[]> {
    await this.requireProject(projectId, orgId);
    const tables = await this.tablesRepository.getTablesByProjectId(projectId);
    const counts = await this.tablesRepository.getRowCountsForTables(tables.map(t => t.table_id));
    return tables.map(table => ({ ...table, row_count: counts.get(table.table_id) || 0 }));
  }

  async getTableDetail(projectId: string, orgId: string, tableId: string): Promise<{ table: Table; rows: TableRow[] }> {
    const table = await this.requireTable(projectId, orgId, tableId);
    const rows = await this.tablesRepository.getTableRows(tableId);
    return { table, rows };
  }

  async renameTable(projectId: string, orgId: string, tableId: string, newName: string): Promise<Table> {
    await this.requireTable(projectId, orgId, tableId);
    const name = this.normaliseName(newName);
    await this.assertTableNameFree(projectId, name, tableId);

    await this.withTableNameConflict(name, () => this.tablesRepository.updateTableName(tableId, name));
    const updated = await this.tablesRepository.getTableById(projectId, tableId);
    const row_count = await this.tablesRepository.getRowCountForTable(tableId);
    return { ...updated, row_count };
  }

  async renameColumn(
    projectId: string,
    orgId: string,
    tableId: string,
    columnId: string,
    newName: string
  ): Promise<{ table: Table; rows: TableRow[] }> {
    await this.requireProject(projectId, orgId);
    const name = this.normaliseName(newName);

    // Read-modify-write of the columns array under a row lock (ADR-009)
    return this.tablesRepository.transaction(async (manager) => {
      const table = await this.tablesRepository.getTableByIdForUpdate(projectId, tableId, manager);
      if (!table) {
        throw new NotFoundException('Table not found');
      }

      const column = table.columns.find(c => c.column_id === columnId);
      if (!column) {
        throw new NotFoundException('Column not found');
      }
      const clash = table.columns.some(
        c => c.column_id !== columnId && c.name.trim().toLowerCase() === name.toLowerCase()
      );
      if (clash) {
        throw new ConflictException(`A column named "${name}" already exists in this table`);
      }
      // Update column name
      const updatedColumns = table.columns.map(c =>
        c.column_id === columnId ? { ...c, name } : c
      );

      await this.tablesRepository.updateTableColumns(tableId, updatedColumns, manager);

      const rows = await this.tablesRepository.getTableRows(tableId, manager);
      return { table: { ...table, columns: updatedColumns }, rows };
    });
  }

  async deleteTable(projectId: string, orgId: string, tableId: string): Promise<void> {
    await this.requireTable(projectId, orgId, tableId);

    // Check if table is referenced in master table
    const isReferenced = await this.tablesRepository.isTableReferencedInMasterTable(projectId, tableId);
    if (isReferenced) {
      throw new BadRequestException('Cannot delete table that is referenced in master table');
    }

    await this.tablesRepository.deleteTable(tableId);
  }

  async reuploadTable(
    projectId: string,
    orgId: string,
    tableId: string,
    csvBuffer: Buffer
  ): Promise<{ table: Table; rows: TableRow[] }> {
    await this.requireProject(projectId, orgId);

    // Parse new CSV
    const csvContent = csvBuffer.toString('utf-8');
    const { headers, rows } = this.parseCSV(csvContent);

    if (headers.length === 0) {
      throw new BadRequestException('CSV must have at least one column');
    }

    if (rows.length === 0) {
      throw new BadRequestException('CSV must have at least one row of data');
    }

    // Generate new columns (keep same column_ids if possible, but re-infer types)
    const newColumns = this.generateColumns(headers, rows);

    const tableRows: Omit<TableRow, 'row_id'>[] = rows.map(rowData => ({
      data: this.mapRowToColumnIds(newColumns, rowData),
    }));

    // Replace columns and rows under a row lock (ADR-009)
    return this.tablesRepository.transaction(async (manager) => {
      const table = await this.tablesRepository.getTableByIdForUpdate(projectId, tableId, manager);
      if (!table) {
        throw new NotFoundException('Table not found');
      }

      await this.tablesRepository.updateTableColumns(tableId, newColumns, manager);

      // Delete existing rows and insert new ones
      await this.tablesRepository.deleteTableRows(tableId, manager);
      await this.tablesRepository.insertTableRows(tableId, tableRows, manager);

      const activeRows = await this.tablesRepository.getTableRows(tableId, manager);
      return { table: { ...table, columns: newColumns }, rows: activeRows };
    });
  }

  private async requireProject(projectId: string, orgId: string): Promise<void> {
    const exists = await this.tablesRepository.projectExists(projectId, orgId);
    if (!exists) {
      throw new NotFoundException('Project not found');
    }
  }

  private async requireTable(projectId: string, orgId: string, tableId: string): Promise<Table> {
    await this.requireProject(projectId, orgId);
    const table = await this.tablesRepository.getTableById(projectId, tableId);
    if (!table) {
      throw new NotFoundException('Table not found');
    }
    return table;
  }

  private normaliseName(name: string): string {
    const trimmed = (name || '').trim();
    if (!trimmed) {
      throw new BadRequestException('Name cannot be blank');
    }
    return trimmed;
  }

  private async assertTableNameFree(projectId: string, name: string, excludeTableId?: string): Promise<void> {
    const existing = await this.tablesRepository.findActiveTableByName(projectId, name, excludeTableId);
    if (existing) {
      throw new ConflictException(`A table named "${name}" already exists in this project`);
    }
  }

  // Maps a unique-index violation on the active table name to the FR-TBL-005 409
  private async withTableNameConflict<T>(name: string, write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      const err = error as { code?: string; constraint?: string; driverError?: { code?: string; constraint?: string } };
      const code = err.code || err.driverError?.code;
      const constraint = err.constraint || err.driverError?.constraint;
      if (code === '23505' && constraint === TABLE_NAME_INDEX) {
        throw new ConflictException(`A table named "${name}" already exists in this project`);
      }
      throw error;
    }
  }

  private parseCSV(csvContent: string): { headers: string[]; rows: string[][] } {
    let records: string[][];
    try {
      records = parse(csvContent.replace(/^\uFEFF/, ''), {
        columns: false,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true,
      }) as string[][];
    } catch (error) {
      this.logger.warn(`CSV parse failed: ${error}`);
      throw new BadRequestException(`Malformed CSV: ${(error as Error).message}`);
    }

    if (records.length === 0) {
      throw new BadRequestException('CSV file is empty');
    }

    const [headers, ...rows] = records;
    return { headers, rows };
  }

  private generateColumns(headers: string[], rows: string[][]): TableColumn[] {
    const columns: TableColumn[] = [];
    const usedNames = new Set<string>();

    headers.forEach((header, index) => {
      // Handle duplicate names (case-insensitive): Name, name, NAME -> Name, name_1, NAME_2
      const baseName = header || `Column ${index + 1}`;
      let name = baseName;
      let counter = 1;
      while (usedNames.has(name.toLowerCase())) {
        name = `${baseName}_${counter}`;
        counter++;
      }
      usedNames.add(name.toLowerCase());

      // Infer data type
      const dataType = this.inferColumnType(rows.map(row => row[index]));

      columns.push({
        column_id: uuidv4(),
        name,
        data_type: dataType,
      });
    });

    return columns;
  }

  private inferColumnType(values: string[]): 'text' | 'number' {
    // Sample up to 100 values
    const sampleValues = values.slice(0, 100);

    // Check if all non-empty values can be parsed as numbers
    const numericValues = sampleValues.filter(v => v && v.trim()).every(v => {
      const num = parseFloat(v.trim());
      return !isNaN(num) && isFinite(num);
    });

    return numericValues ? 'number' : 'text';
  }

  private mapRowToColumnIds(columns: TableColumn[], rowData: string[]): Record<string, any> {
    const data: Record<string, any> = {};
    columns.forEach((column, index) => {
      const value = rowData[index] || '';
      data[column.column_id] = column.data_type === 'number' && value
        ? parseFloat(value)
        : value;
    });
    return data;
  }
}