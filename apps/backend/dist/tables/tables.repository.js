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
Object.defineProperty(exports, "__esModule", { value: true });
exports.TablesRepository = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
const row_entity_1 = require("./entities/row.entity");
const table_entity_1 = require("./entities/table.entity");
const project_entity_1 = require("../projects/entities/project.entity");
const publish_conditions_1 = require("../projects/publish-conditions");
let TablesRepository = class TablesRepository {
    constructor(connection) {
        this.connection = connection;
        this.table_repository = this.connection.getRepository(table_entity_1.Table);
        this.row_repository = this.connection.getRepository(row_entity_1.Row);
    }
    async createTable(projectId, name, columns, manager) {
        const repository = this.tables(manager);
        const table = repository.create({
            project_id: projectId,
            name,
            columns,
        });
        return repository.save(table);
    }
    async getTablesByProjectId(projectId) {
        return this.table_repository.find({
            where: {
                project_id: projectId,
                status: 'active'
            },
            order: { created_at: 'DESC' }
        });
    }
    async projectExists(projectId, orgId) {
        const count = await this.connection.getRepository(project_entity_1.Project).count({
            where: { project_id: projectId, org_id: orgId },
        });
        return count > 0;
    }
    async getTableById(projectId, tableId) {
        return this.table_repository.findOne({
            where: {
                table_id: tableId,
                project_id: projectId,
                status: 'active'
            }
        });
    }
    async transaction(work) {
        return this.connection.transaction(work);
    }
    async getTableByIdForUpdate(projectId, tableId, manager) {
        return manager.getRepository(table_entity_1.Table).findOne({
            where: { table_id: tableId, project_id: projectId, status: 'active' },
            lock: { mode: 'pessimistic_write' },
        });
    }
    async findActiveTableByName(projectId, name, excludeTableId) {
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
    async updateTableName(tableId, newName) {
        await this.table_repository.update({ table_id: tableId }, { name: newName, updated_at: new Date() });
    }
    async updateTableColumns(tableId, columns, manager) {
        await this.tables(manager).update({ table_id: tableId }, { columns: columns, updated_at: new Date() });
    }
    async deleteTable(tableId) {
        await this.table_repository.update({ table_id: tableId }, { status: 'deleted', updated_at: new Date() });
        await this.deleteTableRows(tableId);
    }
    async insertTableRows(tableId, rows, manager) {
        if (rows.length === 0)
            return;
        for (const row of rows) {
            await this.rows(manager).save({
                table_id: tableId,
                data: row.data,
                status: 'active',
            });
        }
    }
    async deleteTableRows(tableId, manager) {
        await this.rows(manager).update({ table_id: tableId }, { status: 'deleted', updated_at: new Date() });
    }
    async getTableRows(tableId, manager) {
        return await this.rows(manager).find({
            where: {
                table_id: tableId,
                status: 'active'
            }
        });
    }
    async getRowCountsForTables(tableIds) {
        const counts = new Map();
        if (tableIds.length === 0)
            return counts;
        const result = await this.row_repository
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
    async getRowCountForTable(tableId, manager) {
        return await this.rows(manager).count({
            where: {
                table_id: tableId,
                status: 'active'
            }
        });
    }
    async isTableReferencedInMasterTable(projectId, tableId) {
        const rows = await this.connection.query(`SELECT columns, joins FROM master_tables WHERE project_id = $1 AND status = 'active'`, [projectId]);
        return rows.some((row) => (0, publish_conditions_1.masterTableReferences)(row.columns, row.joins, tableId));
    }
    tables(manager) {
        return manager ? manager.getRepository(table_entity_1.Table) : this.table_repository;
    }
    rows(manager) {
        return manager ? manager.getRepository(row_entity_1.Row) : this.row_repository;
    }
};
TablesRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.Connection])
], TablesRepository);
exports.TablesRepository = TablesRepository;
//# sourceMappingURL=tables.repository.js.map