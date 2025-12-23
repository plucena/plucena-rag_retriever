import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/data-table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { 
  Loader2, 
  Plus, 
  Trash2, 
  ExternalLink, 
  CheckCircle, 
  Clock,
  Search,
  Download,
  Filter,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface TiktokVideo {
  videoid: string;
  url: string | null;
  img_url: string | null;
  parsed: boolean | null;
  createdat: string | null;
}

const tableConfig = {
  name: "TikTok Queue",
  description: "View and manage TikTok videos in the processing queue",
  endpoint: "/api/tiktok-queue",
  primaryKey: "videoid"
};

export default function TiktokQueue() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("createdat");
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newVideoId, setNewVideoId] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const { toast } = useToast();

  const limit = 50;

  // Fetch data with pagination and search
  const { data, isLoading, error } = useQuery({
    queryKey: [tableConfig.endpoint, { page, limit, search, sortBy, sortOrder, unparsedOnly: true }],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        search,
        sortBy,
        sortOrder,
        unparsedOnly: 'true'
      });
      const response = await fetch(`${tableConfig.endpoint}?${params}`);
      if (!response.ok) throw new Error('Failed to fetch data');
      return response.json();
    }
  });

  const totalPages = Math.ceil((data?.total || 0) / limit);

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `${tableConfig.endpoint}/${encodeURIComponent(id)}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [tableConfig.endpoint] });
      toast({
        title: "Success",
        description: "Record deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error", 
        description: error.message || "Failed to delete record",
        variant: "destructive",
      });
    }
  });

  // Add video mutation
  const addVideoMutation = useMutation({
    mutationFn: async (video: { videoid: string; url: string }) => {
      const res = await apiRequest("POST", tableConfig.endpoint, video);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [tableConfig.endpoint] });
      setNewVideoId("");
      setNewUrl("");
      setIsModalOpen(false);
      toast({
        title: "Success",
        description: "TikTok video added successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add TikTok video",
        variant: "destructive",
      });
    }
  });

  // Mark as parsed mutation
  const markParsedMutation = useMutation({
    mutationFn: async (videoid: string) => {
      const res = await apiRequest("PATCH", `${tableConfig.endpoint}/${videoid}`, { parsed: true });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [tableConfig.endpoint] });
      toast({
        title: "Success",
        description: "Video marked as parsed",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update video",
        variant: "destructive",
      });
    }
  });

  const handleDelete = async (record: any) => {
    if (confirm('Are you sure you want to delete this record?')) {
      const id = record[tableConfig.primaryKey];
      deleteMutation.mutate(id);
    }
  };

  const handleEdit = (record: any) => {
    // For now, just show the record details
    console.log("Edit record:", record);
  };

  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('desc');
    }
  };

  const handleExport = async (format: 'json' | 'csv' = 'json') => {
    try {
      const response = await fetch(`/api/export/tiktok-queue?format=${format}`);
      if (!response.ok) throw new Error('Failed to export data');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `tiktok_queue_${new Date().toISOString().split('T')[0]}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      
      toast({
        title: "Success",
        description: `Data exported successfully as ${format.toUpperCase()}`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to export data",
        variant: "destructive",
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVideoId.trim()) {
      toast({
        title: "Error",
        description: "Please enter a video ID",
        variant: "destructive",
      });
      return;
    }
    addVideoMutation.mutate({
      videoid: newVideoId.trim(),
      url: newUrl.trim() || ""
    });
  };

  return (
    <>
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{tableConfig.name}</h1>
            <p className="mt-1 text-sm text-gray-500">{tableConfig.description}</p>
          </div>
          
          <div className="mt-4 sm:mt-0 flex items-center space-x-3">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Search videos..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 w-64"
              />
            </div>
            
            {/* Add Video Button */}
            <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Video
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Add TikTok Video</DialogTitle>
                </DialogHeader>
                
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="videoid">Video ID</Label>
                    <Input
                      id="videoid"
                      value={newVideoId}
                      onChange={(e) => setNewVideoId(e.target.value)}
                      placeholder="Enter TikTok video ID"
                      disabled={addVideoMutation.isPending}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="url">URL</Label>
                    <Input
                      id="url"
                      value={newUrl}
                      onChange={(e) => setNewUrl(e.target.value)}
                      placeholder="Enter TikTok video URL"
                      disabled={addVideoMutation.isPending}
                    />
                  </div>
                  
                  <div className="flex justify-end space-x-2">
                    <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} disabled={addVideoMutation.isPending}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={addVideoMutation.isPending}>
                      {addVideoMutation.isPending ? "Adding..." : "Add Video"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
            
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 p-6 overflow-auto">
        <div className="space-y-6">
          {/* Table Controls */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
              <div className="flex items-center space-x-4">
                <Badge variant="secondary">
                  {data?.total || 0} records
                </Badge>
                {selectedRows.size > 0 && (
                  <Badge variant="destructive">
                    {selectedRows.size} selected
                  </Badge>
                )}
              </div>

              <div className="flex items-center space-x-3">
                {/* Pagination Controls */}
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page <= 1}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm text-gray-700">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Data Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            {isLoading ? (
              <div className="p-6 text-center">
                <Loader2 className="h-8 w-8 animate-spin mx-auto text-border" />
                <p className="mt-2 text-gray-500">Loading data...</p>
              </div>
            ) : error ? (
              <div className="p-6 text-center text-red-600">
                Error loading data: {(error as Error).message}
              </div>
            ) : (
              <DataTable
                table="tiktok-queue"
                data={data?.data || []}
                loading={isLoading}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onSort={handleSort}
                sortBy={sortBy}
                sortOrder={sortOrder}
                selectedRows={selectedRows}
                onSelectRows={setSelectedRows}
              />
            )}
          </div>
        </div>
      </div>
    </>
  );
}