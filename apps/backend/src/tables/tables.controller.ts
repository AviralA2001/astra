import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  ParseUUIDPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { TablesService } from './tables.service';
import { UploadTableDto } from './dto/upload-table.dto';
import { RenameTableDto } from './dto/rename-table.dto';
import { RenameColumnDto } from './dto/rename-column.dto';
import { TableResponseDto } from './dto/table-response.dto';
import { TableDetailResponseDto } from './dto/table-detail-response.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';

// TODO: Replace with actual authenticated user when auth is implemented
const PLACEHOLDER_org_id = '550e8400-e29b-41d4-a716-446655440000';

@Controller('projects/:projectId/tables')
export class TablesController {
  constructor(private readonly tablesService: TablesService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadTable(
    @CurrentUser() user: any,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @UploadedFile() file: any,
  ): Promise<TableResponseDto> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (!file.originalname.toLowerCase().endsWith('.csv')) {
      throw new BadRequestException('Only CSV files are supported');
    }

    const table = await this.tablesService.uploadTable(projectId, user.org_id, file.buffer, file.originalname);

    return {
      table_id: table.table_id,
      name: table.name,
      column_count: table.columns.length,
      row_count: table.row_count,
      created_at: table.created_at,
    };
  }

  @Get()
  async getTables(@CurrentUser() user: any, @Param('projectId', ParseUUIDPipe) projectId: string): Promise<TableResponseDto[]> {
    console.log('Fetching tables for projectId:', projectId);

    const tables = await this.tablesService.getTables(projectId, user.org_id);
    return tables.map(table => ({
      table_id: table.table_id,
      name: table.name,
      column_count: table.columns.length,
      row_count: table.row_count,
      created_at: table.created_at,
    }));
  }

  @Get(':tableId')
  async getTableDetail(
    @CurrentUser() user: any,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('tableId', ParseUUIDPipe) tableId: string,
  ): Promise<TableDetailResponseDto> {

    const { table, rows } = await this.tablesService.getTableDetail(projectId, user.org_id, tableId);
    return {
      table_id: table.table_id,
      name: table.name,
      columns: table.columns,
      rows,
    };
  }

  @Patch(':tableId')
  async renameTable(
    @CurrentUser() user: any,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('tableId', ParseUUIDPipe) tableId: string,
    @Body() dto: RenameTableDto,
  ): Promise<TableResponseDto> {

    const table = await this.tablesService.renameTable(projectId, user.org_id, tableId, dto.new_name);
    return {
      table_id: table.table_id,
      name: table.name,
      column_count: table.columns.length,
      row_count: table.row_count,
      created_at: table.created_at,
    };
  }

  @Patch(':tableId/columns/:columnId')
  async renameColumn(
    @CurrentUser() user: any,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('tableId', ParseUUIDPipe) tableId: string,
    @Param('columnId', ParseUUIDPipe) columnId: string,
    @Body() dto: RenameColumnDto,
  ): Promise<TableDetailResponseDto> {
    
    const { table, rows } = await this.tablesService.renameColumn(projectId, user.org_id, tableId, columnId, dto.new_name);
    return {
      table_id: table.table_id,
      name: table.name,
      columns: table.columns,
      rows,
    };
  }

  @Delete(':tableId')
  async deleteTable(
    @CurrentUser() user: any,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('tableId', ParseUUIDPipe) tableId: string,
  ): Promise<void> {

    await this.tablesService.deleteTable(projectId, user.org_id, tableId);
  }

  @Post(':tableId/reupload')
  @UseInterceptors(FileInterceptor('file'))
  async reuploadTable(
    @CurrentUser() user: any,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('tableId', ParseUUIDPipe) tableId: string,
    @UploadedFile() file: any,
  ): Promise<TableDetailResponseDto> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (!file.originalname.toLowerCase().endsWith('.csv')) {
      throw new BadRequestException('Only CSV files are supported');
    }

    const { table, rows } = await this.tablesService.reuploadTable(projectId, user.org_id, tableId, file.buffer);
    return {
      table_id: table.table_id,
      name: table.name,
      columns: table.columns,
      rows,
    };
  }
}