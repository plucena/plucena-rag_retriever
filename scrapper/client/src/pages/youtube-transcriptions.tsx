import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Search, ExternalLink, Calendar, FileText, Video, Sparkles, Loader2, Download, Play, AlertCircle, CheckCircle, Filter, X, Clock, Trash2 } from "lucide-react";
import { YouTubeTranscription } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function YouTubeTranscriptions() {
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [parsedFilter, setParsedFilter] = useState("");
  const [showImportReport, setShowImportReport] = useState(false);
  const [importReport, setImportReport] = useState<any>(null);
  const [showTranscriptModal, setShowTranscriptModal] = useState(false);
  const [selectedTranscript, setSelectedTranscript] = useState<any>(null);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [scheduleWeekday, setScheduleWeekday] = useState<string>("");
  const [scheduleHour, setScheduleHour] = useState<string>("0");
  const [scheduleMinute, setScheduleMinute] = useState<string>("0");
  const itemsPerPage = 20;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery<{ transcriptions: YouTubeTranscription[], total: number }>({
    queryKey: ['/api/youtube/transcriptions', currentPage, search, parsedFilter],
    queryFn: async () => {
      const offset = (currentPage - 1) * itemsPerPage;
      const params = new URLSearchParams({
        limit: itemsPerPage.toString(),
        offset: offset.toString(),
      });
      
      if (search) {
        params.append('search', search);
      }
      
      if (parsedFilter) {
        params.append('parsed', parsedFilter);
      }
      
      const response = await fetch(`/api/youtube/transcriptions?${params}`);
      if (!response.ok) {
        throw new Error('Failed to fetch YouTube transcriptions');
      }
      return response.json();
    }
  });

  const transcriptions = data?.transcriptions || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / itemsPerPage);

  const handleSearch = () => {
    setCurrentPage(1);
  };

  // Fetch schedules
  const { data: schedulesData } = useQuery({
    queryKey: ["/api/schedule/config", { jobType: "youtube-transcriptions" }],
    queryFn: async () => {
      const response = await fetch("/api/schedule/config?jobType=youtube-transcriptions");
      if (!response.ok) throw new Error("Failed to fetch schedules");
      return response.json();
    },
  });

  // Create schedule mutation
  const createScheduleMutation = useMutation({
    mutationFn: async (scheduleData: any) => {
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

  // Delete schedule mutation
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

  const handleCreateSchedule = () => {
    const scheduleData = {
      jobType: "youtube-transcriptions",
      weekday: scheduleWeekday === "" ? null : parseInt(scheduleWeekday),
      hour: parseInt(scheduleHour),
      minute: parseInt(scheduleMinute),
      enabled: true,
    };
    createScheduleMutation.mutate(scheduleData);
  };

  // Import transcriptions mutation
  const importMutation = useMutation({
    mutationFn: async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 300000); // 5 minute timeout
      
      try {
        const response = await fetch("/api/youtube/transcriptions/import", {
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
          throw new Error('Transcription import request timed out after 5 minutes');
        }
        throw error;
      }
    },
    onSuccess: (data) => {
      setImportReport(data);
      setShowImportReport(true);
      toast({
        title: "Transcription Import Completed", 
        description: `Processed ${data.totalTranscriptions} transcriptions with ${data.totalErrors} errors`,
        variant: data.totalErrors > 0 ? "destructive" : "default",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/youtube/transcriptions'] });
    },
    onError: (error: Error) => {
      console.error("Transcription import error:", error);
      // Check if import is already running (409 status)
      const isConflict = error.message && error.message.includes("already running");
      toast({
        title: isConflict ? "Import Already Running" : "Import Failed",
        description: isConflict 
          ? "A transcription import is already in progress. Please wait for it to complete."
          : error.message || "Failed to import transcriptions",
        variant: "destructive",
      });
    },
  });

  // Summarize mutation
  const summarizeMutation = useMutation({
    mutationFn: async (videoId: string) => {
      const response = await fetch(`/api/youtube/transcriptions/${videoId}/summarize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to generate summary');
      }
      return response.json();
    },
    onSuccess: (data, videoId) => {
      toast({
        title: "Summary Generated",
        description: `AI summary created for video ${videoId}`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/youtube/transcriptions'] });
    },
    onError: (error: any) => {
      toast({
        title: "Summary Failed",
        description: error.message || "Failed to generate summary",
        variant: "destructive",
      });
    },
  });

  const handleSummarize = (videoId: string) => {
    summarizeMutation.mutate(videoId);
  };

  // Summarize all mutation
  const summarizeAllMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/youtube/transcriptions/summarize-all', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to summarize all transcriptions');
      }
      return response.json();
    },
    onSuccess: (data) => {
      const remainingText = data.remaining > 0 ? ` (${data.remaining} remaining)` : '';
      toast({
        title: "Batch Summary Complete",
        description: `Processed ${data.processed} transcriptions${data.errors.length > 0 ? ` with ${data.errors.length} errors` : ''}${remainingText}`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/youtube/transcriptions'] });
    },
    onError: (error: any) => {
      toast({
        title: "Batch Summary Failed",
        description: error.message || "Failed to summarize all transcriptions",
        variant: "destructive",
      });
    },
  });

  const handleSummarizeAll = () => {
    summarizeAllMutation.mutate();
  };

  if (error) {
    return (
      <div className="p-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-red-600">Error</CardTitle>
            <CardDescription>
              Failed to load YouTube transcriptions. Please try again.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-gray-600">{total} records in database</p>
        <div className="flex items-center space-x-2">
          <Button
            onClick={() => importMutation.mutate()}
            disabled={importMutation.isPending}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {importMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-2" />
            )}
            Run Import Transcriptions Flow
          </Button>
          <Button
            onClick={handleSummarizeAll}
            disabled={summarizeAllMutation.isPending}
            className="bg-purple-600 hover:bg-purple-700"
          >
            {summarizeAllMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 mr-2" />
            )}
            Summarize All Videos
          </Button>
        </div>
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
          <div style={{ marginBottom: showScheduleForm ? "16px" : "0" }}>
            {schedulesData.map((schedule: any) => {
              const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
              const weekdayDisplay = schedule.weekday !== null ? weekdayNames[schedule.weekday] : "Every day";
              const timeDisplay = `${schedule.hour.toString().padStart(2, '0')}:${schedule.minute.toString().padStart(2, '0')}`;
              
              return (
                <div key={schedule.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", backgroundColor: "#f9fafb", borderRadius: "6px", marginBottom: "8px" }}>
                  <div>
                    <p style={{ margin: "0", fontSize: "14px", fontWeight: "500", color: "#111827" }}>
                      {weekdayDisplay} at {timeDisplay}
                    </p>
                    <p style={{ margin: "4px 0 0 0", fontSize: "12px", color: "#6b7280" }}>
                      {schedule.enabled ? "Enabled" : "Disabled"} • Last run: {schedule.lastRun ? new Date(schedule.lastRun).toLocaleString() : "Never"}
                    </p>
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
                      borderRadius: "6px",
                      fontSize: "13px",
                      cursor: "pointer"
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
          <div style={{ backgroundColor: "#f9fafb", padding: "16px", borderRadius: "6px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "12px", marginBottom: "12px" }}>
              <div>
                <label style={{ display: "block", fontSize: "13px", fontWeight: "500", color: "#374151", marginBottom: "4px" }}>
                  Weekday (optional)
                </label>
                <select
                  value={scheduleWeekday}
                  onChange={(e) => setScheduleWeekday(e.target.value)}
                  data-testid="select-weekday"
                  style={{
                    width: "100%",
                    padding: "8px",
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
                <label style={{ display: "block", fontSize: "13px", fontWeight: "500", color: "#374151", marginBottom: "4px" }}>
                  Hour (UTC)
                </label>
                <select
                  value={scheduleHour}
                  onChange={(e) => setScheduleHour(e.target.value)}
                  data-testid="select-hour"
                  style={{
                    width: "100%",
                    padding: "8px",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "14px"
                  }}
                >
                  {Array.from({ length: 24 }, (_, i) => (
                    <option key={i} value={i}>{i.toString().padStart(2, '0')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "13px", fontWeight: "500", color: "#374151", marginBottom: "4px" }}>
                  Minute
                </label>
                <select
                  value={scheduleMinute}
                  onChange={(e) => setScheduleMinute(e.target.value)}
                  data-testid="select-minute"
                  style={{
                    width: "100%",
                    padding: "8px",
                    border: "1px solid #d1d5db",
                    borderRadius: "6px",
                    fontSize: "14px"
                  }}
                >
                  {Array.from({ length: 60 }, (_, i) => (
                    <option key={i} value={i}>{i.toString().padStart(2, '0')}</option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                onClick={handleCreateSchedule}
                disabled={createScheduleMutation.isPending}
                data-testid="button-save-schedule"
                style={{
                  padding: "8px 16px",
                  backgroundColor: "#10b981",
                  color: "white",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "14px",
                  fontWeight: "500",
                  cursor: "pointer"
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
                  backgroundColor: "#6b7280",
                  color: "white",
                  border: "none",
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

      {/* Search Bar */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Search Transcriptions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex space-x-2">
            <Input
              placeholder="Search by video ID or URL..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              className="flex-1"
            />
            <Button onClick={handleSearch} className="bg-red-600 hover:bg-red-700">
              <Search className="h-4 w-4 mr-2" />
              Search
            </Button>
            <Button
              variant={parsedFilter === "false" ? "default" : "outline"}
              onClick={() => {
                const newFilter = parsedFilter === "false" ? "" : "false";
                setParsedFilter(newFilter);
                setCurrentPage(1);
              }}
            >
              <Filter className="w-4 h-4 mr-2" />
              {parsedFilter === "false" ? "Show Unparsed Only" : "Show Unparsed"}
              {parsedFilter === "false" && <X className="w-4 h-4 ml-2" />}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Transcriptions List */}
      <div className="grid gap-4">
        {isLoading ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <Card key={i}>
                <CardHeader>
                  <div className="animate-pulse">
                    <div className="h-4 bg-gray-200 rounded w-1/4 mb-2"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="animate-pulse space-y-2">
                    <div className="h-4 bg-gray-200 rounded"></div>
                    <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : transcriptions.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>No Transcriptions Found</CardTitle>
              <CardDescription>
                {search ? `No transcriptions match "${search}"` : "No YouTube transcriptions available"}
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          transcriptions.map((transcription) => (
            <Card key={transcription.videoId} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-lg flex items-center space-x-2">
                      <Video className="h-4 w-4 text-red-600" />
                      <span>Video ID: {transcription.videoId}</span>
                    </CardTitle>
                    {transcription.videoId && (
                      <div className="flex items-center space-x-2">
                        <ExternalLink className="h-3 w-3 text-gray-500" />
                        <a 
                          href={`https://www.youtube.com/watch?v=${transcription.videoId}`} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-800 text-sm truncate max-w-md"
                        >
                          https://www.youtube.com/watch?v={transcription.videoId}
                        </a>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center space-x-4">
                    {transcription.transcript && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setSelectedTranscript(transcription);
                          setShowTranscriptModal(true);
                        }}
                        className="bg-blue-600 hover:bg-blue-700"
                      >
                        <FileText className="h-3 w-3 mr-1" />
                        View Transcript
                      </Button>
                    )}
                    {transcription.transcript && (
                      <Button
                        size="sm"
                        onClick={() => handleSummarize(transcription.videoId!)}
                        disabled={summarizeMutation.isPending}
                        className="bg-purple-600 hover:bg-purple-700"
                      >
                        {summarizeMutation.isPending ? (
                          <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                        ) : (
                          <Sparkles className="h-3 w-3 mr-1" />
                        )}
                        Summarize
                      </Button>
                    )}
                    <div className="flex items-center space-x-2 text-sm text-gray-500">
                      <Calendar className="h-3 w-3" />
                      <span>
                        {transcription.uploadDate 
                          ? new Date(transcription.uploadDate).toLocaleDateString()
                          : 'No date'
                        }
                      </span>
                    </div>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-4">
                {/* AI Summary */}
                {transcription.summary && (
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <Sparkles className="h-4 w-4 text-purple-600" />
                      <span className="font-medium text-sm text-purple-800">AI Summary</span>
                    </div>
                    <div className="p-3 bg-purple-50 rounded-lg border border-purple-200">
                      <p className="text-sm text-purple-900">
                        {transcription.summary}
                      </p>
                    </div>
                  </div>
                )}

              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-600">
                Showing {((currentPage - 1) * itemsPerPage) + 1} to{' '}
                {Math.min(currentPage * itemsPerPage, total)} of {total} transcriptions
              </p>
              <div className="flex space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(currentPage - 1)}
                  disabled={currentPage === 1}
                >
                  Previous
                </Button>
                <span className="flex items-center px-3 py-1 text-sm">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Import Report Modal */}
      <Dialog open={showImportReport} onOpenChange={setShowImportReport}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Transcription Import Report
            </DialogTitle>
            <DialogDescription>
              View detailed results from the transcription import process
            </DialogDescription>
          </DialogHeader>
          
          {importReport && (
            <ScrollArea className="max-h-[60vh] pr-4">
              <div className="space-y-6">
                {/* Summary Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      <span className="font-semibold text-green-800">Transcriptions</span>
                    </div>
                    <p className="text-2xl font-bold text-green-700 mt-1">{importReport.totalTranscriptions}</p>
                    <p className="text-sm text-green-600">Successfully processed</p>
                  </div>
                  
                  <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                    <div className="flex items-center gap-2">
                      <Play className="h-5 w-5 text-blue-600" />
                      <span className="font-semibold text-blue-800">Videos</span>
                    </div>
                    <p className="text-2xl font-bold text-blue-700 mt-1">{importReport.videosProcessed}</p>
                    <p className="text-sm text-blue-600">Videos processed</p>
                  </div>
                  
                  {importReport.totalErrors > 0 && (
                    <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="h-5 w-5 text-red-600" />
                        <span className="font-semibold text-red-800">Errors</span>
                      </div>
                      <p className="text-2xl font-bold text-red-700 mt-1">{importReport.totalErrors}</p>
                      <p className="text-sm text-red-600">Failed videos</p>
                    </div>
                  )}
                  
                  <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                    <div className="flex items-center gap-2">
                      <FileText className="h-5 w-5 text-gray-600" />
                      <span className="font-semibold text-gray-800">Success Rate</span>
                    </div>
                    <p className="text-2xl font-bold text-gray-700 mt-1">
                      {Math.round((importReport.totalTranscriptions / Math.max(importReport.videosProcessed, 1)) * 100)}%
                    </p>
                    <p className="text-sm text-gray-600">Processing success</p>
                  </div>
                </div>

                {/* Success Results */}
                {importReport.results && importReport.results.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold text-green-700 mb-3">Successfully Processed Videos</h3>
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {importReport.results.map((result: any, index: number) => (
                        <div key={index} className="bg-green-50 p-3 rounded border border-green-200">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-green-800">Video ID: {result.videoId}</p>
                              <p className="text-sm text-green-600">URL: {result.videoUrl}</p>
                              <p className="text-sm text-green-600">Transcription Length: {result.transcriptionLength} characters</p>
                            </div>
                            <CheckCircle className="h-5 w-5 text-green-600" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Errors */}
                {importReport.errors && importReport.errors.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold text-red-700 mb-3">Processing Errors</h3>
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {importReport.errors.map((error: any, index: number) => (
                        <div key={index} className="bg-red-50 p-3 rounded border border-red-200">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-red-800">Video ID: {error.videoId}</p>
                              <p className="text-sm text-red-600">URL: {error.videoUrl}</p>
                              <p className="text-sm text-red-600">Error: {error.error}</p>
                            </div>
                            <AlertCircle className="h-5 w-5 text-red-600" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end">
                  <Button onClick={() => setShowImportReport(false)}>
                    Close Report
                  </Button>
                </div>
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

      {/* Transcript Modal */}
      <Dialog open={showTranscriptModal} onOpenChange={setShowTranscriptModal}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Video className="h-5 w-5 text-red-600" />
              Video Transcript - {selectedTranscript?.videoId}
            </DialogTitle>
            <DialogDescription>
              Full transcript from YouTube video
            </DialogDescription>
          </DialogHeader>
          
          {selectedTranscript && (
            <ScrollArea className="max-h-[60vh] pr-4">
              <div className="space-y-4">
                {selectedTranscript.videoId && (
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <ExternalLink className="h-4 w-4 text-gray-600" />
                      <span className="font-medium text-sm">YouTube Video</span>
                    </div>
                    <a 
                      href={`https://www.youtube.com/watch?v=${selectedTranscript.videoId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      https://www.youtube.com/watch?v={selectedTranscript.videoId}
                    </a>
                  </div>
                )}
                
                <div className="bg-white border rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <FileText className="h-4 w-4 text-gray-600" />
                    <span className="font-medium">Full Transcript</span>
                  </div>
                  <div className="prose max-w-none">
                    <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                      {selectedTranscript.transcript || 'No transcript available'}
                    </p>
                  </div>
                </div>
              </div>
            </ScrollArea>
          )}

          <div className="flex justify-end gap-2">
            <Button 
              variant="outline" 
              onClick={() => setShowTranscriptModal(false)}
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}