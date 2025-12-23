import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { TableData, DashboardStats, SearchResult, PaginationOptions } from "@/lib/types";

export function useDashboardStats() {
  return useQuery<DashboardStats>({
    queryKey: ['/api/dashboard/stats'],
  });
}

export function useTableData(table: string, options: PaginationOptions) {
  const endpoint = `/api/${table === 'podcasts' ? 'podcasts' : 
                         table === 'youtube-transcriptions' ? 'youtube-transcriptions' :
                         table === 'youtube-videos' ? 'youtube-videos' :
                         table === 'youtube-queue' ? 'youtube-queue' :
                         table}`;
  
  return useQuery<TableData>({
    queryKey: [endpoint, options],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (options.page) params.append('page', options.page.toString());
      if (options.limit) params.append('limit', options.limit.toString());
      if (options.search) params.append('search', options.search);
      if (options.sortBy) params.append('sortBy', options.sortBy);
      if (options.sortOrder) params.append('sortOrder', options.sortOrder);
      
      const response = await fetch(`${endpoint}?${params}`);
      if (!response.ok) throw new Error('Failed to fetch data');
      return response.json();
    }
  });
}

export function useGlobalSearch(query: string) {
  return useQuery<SearchResult>({
    queryKey: ['/api/search', query],
    queryFn: async () => {
      if (!query) return { linkedin: [], podcasts: [], tweets: [], transcriptions: [], videos: [], tiktokTranscriptions: [] };
      
      const params = new URLSearchParams({ query });
      const response = await fetch(`/api/search?${params}`);
      if (!response.ok) throw new Error('Failed to search');
      return response.json();
    },
    enabled: !!query
  });
}

export function useDeleteRecord(table: string) {
  const queryClient = useQueryClient();
  
  const endpoint = `/api/${table === 'podcasts' ? 'podcasts' : 
                         table === 'youtube-transcriptions' ? 'youtube-transcriptions' :
                         table === 'youtube-videos' ? 'youtube-videos' :
                         table}`;
  
  return useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `${endpoint}/${encodeURIComponent(id)}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [endpoint] });
    }
  });
}

export function useCreateRecord(table: string) {
  const queryClient = useQueryClient();
  
  const endpoint = `/api/${table === 'podcasts' ? 'podcasts' : 
                         table === 'youtube-transcriptions' ? 'youtube-transcriptions' :
                         table === 'youtube-videos' ? 'youtube-videos' :
                         table}`;
  
  return useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", endpoint, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [endpoint] });
    }
  });
}

export function useUpdateRecord(table: string) {
  const queryClient = useQueryClient();
  
  const endpoint = `/api/${table === 'podcasts' ? 'podcasts' : 
                         table === 'youtube-transcriptions' ? 'youtube-transcriptions' :
                         table === 'youtube-videos' ? 'youtube-videos' :
                         table}`;
  
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      return apiRequest("PUT", `${endpoint}/${encodeURIComponent(id)}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [endpoint] });
    }
  });
}
