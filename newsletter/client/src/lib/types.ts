export interface TableData {
  data: any[];
  total: number;
}

export interface DashboardStats {
  linkedin: number;
  podcasts: number;
  tweets: number;
  transcriptions: number;
  videos: number;
}

export interface SearchResult {
  linkedin: any[];
  podcasts: any[];
  tweets: any[];
  transcriptions: any[];
  videos: any[];
  tiktokTranscriptions: any[];
}

export interface PaginationOptions {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}
