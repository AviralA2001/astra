export type ProjectStatus = 'draft' | 'published' | 'closed'

export interface Project {
  project_id: string
  name: string
  org_id: string
  status: ProjectStatus
  publish_conditions?: string[]
  created_at: string
  updated_at: string
}

export interface User {
  id: number;
  name: string;
}

export interface TableColumn {
  column_id: string;
  name: string;
  data_type: 'text' | 'number';
}

// Shape returned by table list, upload and rename (TableResponseDto)
export interface Table {
  table_id: string;
  name: string;
  column_count: number;
  row_count: number;
  created_at: string;
}

export interface TableRow {
  row_id: string;
  data: Record<string, any>;
}

// Shape returned by table detail, column rename and re-upload (TableDetailResponseDto)
export interface TableDetail {
  table_id: string;
  name: string;
  columns: TableColumn[];
  rows: TableRow[];
}
