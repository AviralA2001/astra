"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var TablesService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TablesService = void 0;
const common_1 = require("@nestjs/common");
const sync_1 = require("csv-parse/sync");
const tables_repository_1 = require("./tables.repository");
const uuid_1 = require("uuid");
const TABLE_NAME_INDEX = 'uq_tables_project_active_name';
let TablesService = TablesService_1 = class TablesService {
    constructor(tablesRepository) {
        this.tablesRepository = tablesRepository;
        this.logger = new common_1.Logger(TablesService_1.name);
    }
    async uploadTable(projectId, orgId, csvBuffer, filename) {
        await this.requireProject(projectId, orgId);
        const csvContent = csvBuffer.toString('utf-8');
        const { headers, rows } = this.parseCSV(csvContent);
        if (headers.length === 0) {
            throw new common_1.BadRequestException('CSV must have at least one column');
        }
        if (rows.length === 0) {
            throw new common_1.BadRequestException('CSV must have at least one row of data');
        }
        const tableName = filename.replace(/\.csv$/i, '').trim() || 'Untitled Table';
        await this.assertTableNameFree(projectId, tableName);
        const columns = this.generateColumns(headers, rows);
        const tableRows = rows.map(rowData => ({
            data: this.mapRowToColumnIds(columns, rowData),
        }));
        return this.withTableNameConflict(tableName, () => this.tablesRepository.transaction(async (manager) => {
            const table = await this.tablesRepository.createTable(projectId, tableName, columns, manager);
            await this.tablesRepository.insertTableRows(table.table_id, tableRows, manager);
            const row_count = await this.tablesRepository.getRowCountForTable(table.table_id, manager);
            return Object.assign(Object.assign({}, table), { row_count });
        }));
    }
    async getTables(projectId, orgId) {
        await this.requireProject(projectId, orgId);
        const tables = await this.tablesRepository.getTablesByProjectId(projectId);
        const counts = await this.tablesRepository.getRowCountsForTables(tables.map(t => t.table_id));
        return tables.map(table => (Object.assign(Object.assign({}, table), { row_count: counts.get(table.table_id) || 0 })));
    }
    async getTableDetail(projectId, orgId, tableId) {
        const table = await this.requireTable(projectId, orgId, tableId);
        const rows = await this.tablesRepository.getTableRows(tableId);
        return { table, rows };
    }
    async renameTable(projectId, orgId, tableId, newName) {
        await this.requireTable(projectId, orgId, tableId);
        const name = this.normaliseName(newName);
        await this.assertTableNameFree(projectId, name, tableId);
        await this.withTableNameConflict(name, () => this.tablesRepository.updateTableName(tableId, name));
        const updated = await this.tablesRepository.getTableById(projectId, tableId);
        const row_count = await this.tablesRepository.getRowCountForTable(tableId);
        return Object.assign(Object.assign({}, updated), { row_count });
    }
    async renameColumn(projectId, orgId, tableId, columnId, newName) {
        await this.requireProject(projectId, orgId);
        const name = this.normaliseName(newName);
        return this.tablesRepository.transaction(async (manager) => {
            const table = await this.tablesRepository.getTableByIdForUpdate(projectId, tableId, manager);
            if (!table) {
                throw new common_1.NotFoundException('Table not found');
            }
            const column = table.columns.find(c => c.column_id === columnId);
            if (!column) {
                throw new common_1.NotFoundException('Column not found');
            }
            const clash = table.columns.some(c => c.column_id !== columnId && c.name.trim().toLowerCase() === name.toLowerCase());
            if (clash) {
                throw new common_1.ConflictException(`A column named "${name}" already exists in this table`);
            }
            const updatedColumns = table.columns.map(c => c.column_id === columnId ? Object.assign(Object.assign({}, c), { name }) : c);
            await this.tablesRepository.updateTableColumns(tableId, updatedColumns, manager);
            const rows = await this.tablesRepository.getTableRows(tableId, manager);
            return { table: Object.assign(Object.assign({}, table), { columns: updatedColumns }), rows };
        });
    }
    async deleteTable(projectId, orgId, tableId) {
        await this.requireTable(projectId, orgId, tableId);
        const isReferenced = await this.tablesRepository.isTableReferencedInMasterTable(projectId, tableId);
        if (isReferenced) {
            throw new common_1.BadRequestException('Cannot delete table that is referenced in master table');
        }
        await this.tablesRepository.deleteTable(tableId);
    }
    async reuploadTable(projectId, orgId, tableId, csvBuffer) {
        await this.requireProject(projectId, orgId);
        const csvContent = csvBuffer.toString('utf-8');
        const { headers, rows } = this.parseCSV(csvContent);
        if (headers.length === 0) {
            throw new common_1.BadRequestException('CSV must have at least one column');
        }
        if (rows.length === 0) {
            throw new common_1.BadRequestException('CSV must have at least one row of data');
        }
        const newColumns = this.generateColumns(headers, rows);
        const tableRows = rows.map(rowData => ({
            data: this.mapRowToColumnIds(newColumns, rowData),
        }));
        return this.tablesRepository.transaction(async (manager) => {
            const table = await this.tablesRepository.getTableByIdForUpdate(projectId, tableId, manager);
            if (!table) {
                throw new common_1.NotFoundException('Table not found');
            }
            await this.tablesRepository.updateTableColumns(tableId, newColumns, manager);
            await this.tablesRepository.deleteTableRows(tableId, manager);
            await this.tablesRepository.insertTableRows(tableId, tableRows, manager);
            const activeRows = await this.tablesRepository.getTableRows(tableId, manager);
            return { table: Object.assign(Object.assign({}, table), { columns: newColumns }), rows: activeRows };
        });
    }
    async requireProject(projectId, orgId) {
        const exists = await this.tablesRepository.projectExists(projectId, orgId);
        if (!exists) {
            throw new common_1.NotFoundException('Project not found');
        }
    }
    async requireTable(projectId, orgId, tableId) {
        await this.requireProject(projectId, orgId);
        const table = await this.tablesRepository.getTableById(projectId, tableId);
        if (!table) {
            throw new common_1.NotFoundException('Table not found');
        }
        return table;
    }
    normaliseName(name) {
        const trimmed = (name || '').trim();
        if (!trimmed) {
            throw new common_1.BadRequestException('Name cannot be blank');
        }
        return trimmed;
    }
    async assertTableNameFree(projectId, name, excludeTableId) {
        const existing = await this.tablesRepository.findActiveTableByName(projectId, name, excludeTableId);
        if (existing) {
            throw new common_1.ConflictException(`A table named "${name}" already exists in this project`);
        }
    }
    async withTableNameConflict(name, write) {
        var _a, _b;
        try {
            return await write();
        }
        catch (error) {
            const err = error;
            const code = err.code || ((_a = err.driverError) === null || _a === void 0 ? void 0 : _a.code);
            const constraint = err.constraint || ((_b = err.driverError) === null || _b === void 0 ? void 0 : _b.constraint);
            if (code === '23505' && constraint === TABLE_NAME_INDEX) {
                throw new common_1.ConflictException(`A table named "${name}" already exists in this project`);
            }
            throw error;
        }
    }
    parseCSV(csvContent) {
        let records;
        try {
            records = (0, sync_1.parse)(csvContent.replace(/^\uFEFF/, ''), {
                columns: false,
                skip_empty_lines: true,
                trim: true,
                relax_column_count: true,
            });
        }
        catch (error) {
            this.logger.warn(`CSV parse failed: ${error}`);
            throw new common_1.BadRequestException(`Malformed CSV: ${error.message}`);
        }
        if (records.length === 0) {
            throw new common_1.BadRequestException('CSV file is empty');
        }
        const [headers, ...rows] = records;
        return { headers, rows };
    }
    generateColumns(headers, rows) {
        const columns = [];
        const usedNames = new Set();
        headers.forEach((header, index) => {
            const baseName = header || `Column ${index + 1}`;
            let name = baseName;
            let counter = 1;
            while (usedNames.has(name.toLowerCase())) {
                name = `${baseName}_${counter}`;
                counter++;
            }
            usedNames.add(name.toLowerCase());
            const dataType = this.inferColumnType(rows.map(row => row[index]));
            columns.push({
                column_id: (0, uuid_1.v4)(),
                name,
                data_type: dataType,
            });
        });
        return columns;
    }
    inferColumnType(values) {
        const sampleValues = values.slice(0, 100);
        const numericValues = sampleValues.filter(v => v && v.trim()).every(v => {
            const num = parseFloat(v.trim());
            return !isNaN(num) && isFinite(num);
        });
        return numericValues ? 'number' : 'text';
    }
    mapRowToColumnIds(columns, rowData) {
        const data = {};
        columns.forEach((column, index) => {
            const value = rowData[index] || '';
            data[column.column_id] = column.data_type === 'number' && value
                ? parseFloat(value)
                : value;
        });
        return data;
    }
};
TablesService = TablesService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [tables_repository_1.TablesRepository])
], TablesService);
exports.TablesService = TablesService;
//# sourceMappingURL=tables.service.js.map