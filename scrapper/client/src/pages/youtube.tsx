import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import DataTable from "@/components/tables/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Filter, Database, RefreshCw, X, Clock, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function YouTube() {
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [parsedFilter, setParsedFilter] = useState<string>("");
  const [importResults, setImportResults] = useState<any>(null);
  const [showImportResults, setShowImportResults] = useState(false);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [scheduleWeekday, setScheduleWeekday] = useState<string>("");
  const [scheduleHour, setScheduleHour] = useState<string>("0");
  const [scheduleMinute, setScheduleMinute] = useState<string>("0");
  const itemsPerPage = 10;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch schedules
  const { data: schedulesData } = useQuery({
    queryKey: ["/api/schedule/config", { jobType: "youtube" }],
    queryFn: async () => {
      const response = await fetch("/api/schedule/config?jobType=youtube");
      if (!response.ok) throw new Error("Failed to fetch schedules");
      return response.json();
    },
  });

  const importMutation = useMutation({
    mutationFn: async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 200000); // 3.33 minute timeout
      
      try {
        const response = await fetch("/api/youtube/import", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          signal: controller.signal,
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`HTTP ${response.status}: ${errorText}`);
        }
        
        return await response.json();
      } catch (error) {
        clearTimeout(timeoutId);
        if (error instanceof Error && error.name === 'AbortError') {
          throw new Error('Import request timed out after 3 minutes');
        }
        throw error;
      }
    },
    onSuccess: (data: any) => {
      console.log("YouTube import results:", data);
      
      // Calculate totals from the results
      const totalNew = data.results?.reduce((sum: number, result: any) => sum + (result.newVideosImported || 0), 0) || 0;
      const totalSkipped = data.results?.reduce((sum: number, result: any) => sum + (result.skippedDuplicates || 0), 0) || 0;
      const channelsProcessed = data.channelsProcessed || 0;

      toast({
        title: "YouTube Import Completed",
        description: `Imported ${totalNew} new videos, skipped ${totalSkipped} duplicates from ${channelsProcessed} channels.`,
        variant: "default",
      });

      // Always show import results modal
      setImportResults(data);
      setShowImportResults(true);
      
      // Refresh the videos list
      queryClient.invalidateQueries({ queryKey: ["/api/youtube/videos"] });
    },
    onError: (error: any) => {
      console.error("YouTube import error:", error);
      toast({
        title: "Import Failed",
        description: error.message || "Failed to import YouTube videos. Please try again.",
        variant: "destructive",
      });
    },
  });

  const createScheduleMutation = useMutation({
    mutationFn: async () => {
      const scheduleData = {
        jobType: "youtube",
        weekday: scheduleWeekday === "" ? null : parseInt(scheduleWeekday),
        hour: parseInt(scheduleHour),
        minute: parseInt(scheduleMinute),
        enabled: true,
      };
      const response = await apiRequest("POST", "/api/schedule/config", scheduleData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule/config"] });
      setShowScheduleForm(false);
      setScheduleWeekday("");
      setScheduleHour("0");
      setScheduleMinute("0");
      toast({
        title: "Schedule Created",
        description: "Auto-run schedule has been created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Schedule Creation Failed",
        description: error.message || "Failed to create schedule",
        variant: "destructive",
      });
    },
  });

  const deleteScheduleMutation = useMutation({
    mutationFn: async (scheduleId: number) => {
      await apiRequest("DELETE", `/api/schedule/config/${scheduleId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule/config"] });
      toast({
        title: "Schedule Deleted",
        description: "Auto-run schedule has been deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Delete Failed",
        description: error.message || "Failed to delete schedule",
        variant: "destructive",
      });
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ["/api/youtube/videos", { 
      limit: itemsPerPage, 
      offset: (currentPage - 1) * itemsPerPage, 
      search,
      parsed: parsedFilter
    }],
    enabled: true,
    queryFn: async () => {
      const params = new URLSearchParams({
        limit: itemsPerPage.toString(),
        offset: ((currentPage - 1) * itemsPerPage).toString(),
        ...(search && { search }),
        ...(parsedFilter && { parsed: parsedFilter })
      });
      
      console.log("Making API request with params:", params.toString());
      console.log("parsedFilter value:", parsedFilter);
      
      const response = await fetch(`/api/youtube/videos?${params}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }
      return response.json();
    },
  });

  const columns = [
    {
      key: "videoId",
      label: "Video ID",
      render: (video: any) => (
        <div className="flex items-center">
          <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center mr-3">
            <i className="fab fa-youtube text-red-500"></i>
          </div>
          <div>
            <p className="font-medium text-gray-900">{video.videoId}</p>
            <p className="text-sm text-gray-500">
              {video.parsed ? "Parsed" : "Not parsed"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "url",
      label: "URL",
      render: (video: any) => (
        video.url ? (
          <a 
            href={video.url} 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-800 text-sm"
          >
            View Video
          </a>
        ) : (
          <span className="text-gray-400 text-sm">No URL</span>
        )
      ),
    },
    {
      key: "thumbnail",
      label: "Thumbnail",
      render: (video: any) => (
        <div className="w-16 h-12 bg-gray-200 rounded flex items-center justify-center">
          <i className="fab fa-youtube text-red-500"></i>
        </div>
      ),
    },
    {
      key: "createdAt",
      label: "Added",
      render: (video: any) => (
        <span className="text-sm text-gray-500">
          {video.createdAt 
            ? new Date(video.createdAt).toLocaleDateString()
            : "Unknown"
          }
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-600">
          {data?.total || 0} videos in database
        </p>
        <Button 
          onClick={() => importMutation.mutate()}
          disabled={importMutation.isPending}
          variant="outline"
        >
          {importMutation.isPending ? (
            <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Database className="w-4 h-4 mr-2" />
          )}
          {importMutation.isPending ? "Importing..." : "Run Youtube import flow"}
        </Button>
      </div>

      <div className="flex items-center space-x-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search videos..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button 
          variant={parsedFilter === "false" ? "default" : "outline"}
          onClick={() => {
            const newFilter = parsedFilter === "false" ? "" : "false";
            console.log("Filter button clicked, changing from", parsedFilter, "to", newFilter);
            setParsedFilter(newFilter);
            setCurrentPage(1);
          }}
        >
          <Filter className="w-4 h-4 mr-2" />
          {parsedFilter === "false" ? "Show Unparsed Only" : "Show Unparsed"}
          {parsedFilter === "false" && <X className="w-4 h-4 ml-2" />}
        </Button>
      </div>

      {/* Auto-Run Schedule Configuration */}
      <div style={{ backgroundColor: "white", border: "1px solid #e5e7eb", borderRadius: "8px", padding: "16px", marginBottom: "24px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Clock style={{ width: "20px", height: "20px", color: "#2563eb" }} />
            <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "600", color: "#111827" }}>Auto-Run Schedule</h3>
          </div>
          {!showScheduleForm && (
            <button
              onClick={() => setShowScheduleForm(true)}
              data-testid="button-add-schedule"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 16px",
                backgroundColor: "#2563eb",
                color: "white",
                border: "none",
                borderRadius: "6px",
                fontSize: "14px",
                fontWeight: "500",
                cursor: "pointer"
              }}
            >
              Add Schedule
            </button>
          )}
        </div>

        {/* Existing Schedules */}
        {schedulesData && schedulesData.length > 0 && (
          <div style={{ marginBottom: "16px" }}>
            {schedulesData.map((schedule: any) => {
              const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
              const weekdayText = schedule.weekday !== null ? weekdayNames[schedule.weekday] : "Every day";
              const timeText = `${String(schedule.hour).padStart(2, '0')}:${String(schedule.minute).padStart(2, '0')} UTC`;
              
              return (
                <div
                  key={schedule.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "12px",
                    backgroundColor: "#f9fafb",
                    borderRadius: "6px",
                    marginBottom: "8px"
                  }}
                  data-testid={`schedule-item-${schedule.id}`}
                >
                  <div>
                    <div style={{ fontWeight: "500", color: "#111827" }}>
                      {weekdayText} at {timeText}
                    </div>
                    <div style={{ fontSize: "12px", color: "#6b7280" }}>
                      {schedule.enabled ? "✓ Active" : "Disabled"}
                      {schedule.lastRun && ` • Last run: ${new Date(schedule.lastRun).toLocaleString()}`}
                    </div>
                  </div>
                  <button
                    onClick={() => deleteScheduleMutation.mutate(schedule.id)}
                    disabled={deleteScheduleMutation.isPending}
                    data-testid={`button-delete-schedule-${schedule.id}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "6px 12px",
                      backgroundColor: "#ef4444",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      fontSize: "14px",
                      cursor: deleteScheduleMutation.isPending ? "not-allowed" : "pointer",
                      opacity: deleteScheduleMutation.isPending ? 0.5 : 1
                    }}
                  >
                    <Trash2 style={{ width: "14px", height: "14px" }} />
                    Delete
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Schedule Form */}
        {showScheduleForm && (
          <div style={{ border: "1px solid #e5e7eb", borderRadius: "6px", padding: "16px", backgroundColor: "#f9fafb" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", marginBottom: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "14px", fontWeight: "500", color: "#374151", marginBottom: "4px" }}>
                  Day (Optional)
                </label>
                <select
                  value={scheduleWeekday}
                  onChange={(e) => setScheduleWeekday(e.target.value)}
                  data-testid="select-weekday"
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "14px"
                  }}
                >
                  <option value="">Every day</option>
                  <option value="0">Sunday</option>
                  <option value="1">Monday</option>
                  <option value="2">Tuesday</option>
                  <option value="3">Wednesday</option>
                  <option value="4">Thursday</option>
                  <option value="5">Friday</option>
                  <option value="6">Saturday</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "14px", fontWeight: "500", color: "#374151", marginBottom: "4px" }}>
                  Hour
                </label>
                <select
                  value={scheduleHour}
                  onChange={(e) => setScheduleHour(e.target.value)}
                  data-testid="select-hour"
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "14px"
                  }}
                >
                  {Array.from({ length: 24 }, (_, i) => (
                    <option key={i} value={i}>{String(i).padStart(2, '0')}:00</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "14px", fontWeight: "500", color: "#374151", marginBottom: "4px" }}>
                  Minute
                </label>
                <select
                  value={scheduleMinute}
                  onChange={(e) => setScheduleMinute(e.target.value)}
                  data-testid="select-minute"
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "14px"
                  }}
                >
                  {Array.from({ length: 60 }, (_, i) => (
                    <option key={i} value={i}>{String(i).padStart(2, '0')}</option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                onClick={() => createScheduleMutation.mutate()}
                disabled={createScheduleMutation.isPending}
                data-testid="button-save-schedule"
                style={{
                  padding: "8px 16px",
                  backgroundColor: "#2563eb",
                  color: "white",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "14px",
                  fontWeight: "500",
                  cursor: createScheduleMutation.isPending ? "not-allowed" : "pointer",
                  opacity: createScheduleMutation.isPending ? 0.5 : 1
                }}
              >
                {createScheduleMutation.isPending ? "Saving..." : "Save Schedule"}
              </button>
              <button
                onClick={() => {
                  setShowScheduleForm(false);
                  setScheduleWeekday("");
                  setScheduleHour("0");
                  setScheduleMinute("0");
                }}
                data-testid="button-cancel-schedule"
                style={{
                  padding: "8px 16px",
                  backgroundColor: "white",
                  color: "#374151",
                  border: "1px solid #d1d5db",
                  borderRadius: "6px",
                  fontSize: "14px",
                  fontWeight: "500",
                  cursor: "pointer"
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      <DataTable
        data={data?.videos || []}
        columns={columns}
        isLoading={isLoading}
        total={data?.total || 0}
        currentPage={currentPage}
        itemsPerPage={itemsPerPage}
        onPageChange={setCurrentPage}
        platform="youtube"
      />



      {/* Import Results Modal */}
      <Dialog open={showImportResults} onOpenChange={setShowImportResults}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Database className="w-5 h-5" />
              YouTube Import Report
            </DialogTitle>
          </DialogHeader>
          
          {importResults && (
            <div className="space-y-6">
              {/* Summary Statistics */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Import Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600">
                        {importResults.totalVideos || 0}
                      </div>
                      <div className="text-sm text-gray-600">New Videos</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-600">
                        {importResults.results?.reduce((sum: number, r: any) => sum + (r.skippedDuplicates || 0), 0) || 0}
                      </div>
                      <div className="text-sm text-gray-600">Skipped Duplicates</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-orange-600">
                        {importResults.channelsProcessed || 0}
                      </div>
                      <div className="text-sm text-gray-600">Channels Processed</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-red-600">
                        {importResults.totalErrors || 0}
                      </div>
                      <div className="text-sm text-gray-600">Errors</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Detailed Channel Results */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Channel Details</CardTitle>
                  <CardDescription>
                    Detailed breakdown for each YouTube channel
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {importResults.results?.map((result: any, index: number) => (
                      <div key={index} className="border rounded-lg p-4 space-y-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-semibold text-gray-900">
                              {result.channelName}
                            </h4>
                            <p className="text-sm text-gray-500">
                              Topic: {result.topic || "N/A"}
                            </p>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-medium text-green-600">
                              +{result.newVideosImported || 0} new
                            </div>
                            <div className="text-xs text-gray-500">
                              {result.skippedDuplicates || 0} duplicates
                            </div>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-4 gap-2 text-sm">
                          <div>
                            <div className="font-medium">{result.totalVideosFound || 0}</div>
                            <div className="text-gray-500 text-xs">Found in Apify</div>
                          </div>
                          <div>
                            <div className="font-medium">{result.existingInDatabase || 0}</div>
                            <div className="text-gray-500 text-xs">Already in DB</div>
                          </div>
                          <div>
                            <div className="font-medium text-green-600">{result.newVideosImported || 0}</div>
                            <div className="text-gray-500 text-xs">Newly Imported</div>
                          </div>
                          <div>
                            <div className="font-medium text-red-600">{result.errors || 0}</div>
                            <div className="text-gray-500 text-xs">Errors</div>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        {result.totalVideosFound > 0 && (
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                              className="bg-green-600 h-2 rounded-full" 
                              style={{
                                width: `${((result.existingInDatabase + result.newVideosImported) / result.totalVideosFound) * 100}%`
                              }}
                            ></div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Errors Section (if any) */}
              {importResults.errors && importResults.errors.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg text-red-600">Import Errors</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {importResults.errors.map((error: any, index: number) => (
                        <div key={index} className="bg-red-50 border border-red-200 rounded p-3">
                          <div className="font-medium text-red-800">{error.channelName}</div>
                          <div className="text-sm text-red-600">{error.error}</div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <Button onClick={() => setShowImportResults(false)}>
              Close Report
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
