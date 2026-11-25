import { TablesService } from './tables.service';
import { RenameTableDto } from './dto/rename-table.dto';
import { RenameColumnDto } from './dto/rename-column.dto';
import { TableResponseDto } from './dto/table-response.dto';
import { TableDetailResponseDto } from './dto/table-detail-response.dto';
export declare class TablesController {
    private readonly tablesService;
    constructor(tablesService: TablesService);
    uploadTable(user: any, projectId: string, file: any): Promise<TableResponseDto>;
    getTables(user: any, projectId: string): Promise<TableResponseDto[]>;
    getTableDetail(user: any, projectId: string, tableId: string): Promise<TableDetailResponseDto>;
    renameTable(user: any, projectId: string, tableId: string, dto: RenameTableDto): Promise<TableResponseDto>;
    renameColumn(user: any, projectId: string, tableId: string, columnId: string, dto: RenameColumnDto): Promise<TableDetailResponseDto>;
    deleteTable(user: any, projectId: string, tableId: string): Promise<void>;
    reuploadTable(user: any, projectId: string, tableId: string, file: any): Promise<TableDetailResponseDto>;
}
