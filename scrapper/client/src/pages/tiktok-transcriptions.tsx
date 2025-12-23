import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  Search, 
  ExternalLink, 
  Upload, 
  X, 
  FileText, 
  Calendar, 
  Eye,
  PlayCircle,
  Clock,
  Users,
  Video,
  Trash2
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface TiktokTranscription {
  id: number;
  videoId: string | null;
  title: string | null;
  transcript: string | null;
  summary: string | null;
  channelName: string | null;
  uploadDate: Date | null;
  viewCount: number | null;
  likeCount: number | null;
  commentCount: number | null;
  duration: number | null;
  mediaType: string | null;
}

export default function TikTokTranscriptionsPage() {
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [showImportReport, setShowImportReport] = useState(false);
  const [importReport, setImportReport] = useState<any>(null);
  const [showTranscriptModal, setShowTranscriptModal] = useState(false);
  const [selectedTranscript, setSelectedTranscript] = useState<any>(null);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [scheduleWeekday, setScheduleWeekday] = useState<string>("");
  const [scheduleHour, setScheduleHour] = useState<string>("0");
  const [scheduleMinute, setScheduleMinute] = useState<string>("0");
  const pageSize = 10;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useQuery<{
    transcriptions: TiktokTranscription[];
    total: number;
  }>({
    queryKey: ["/api/tiktok/transcriptions", { 
      limit: pageSize, 
      offset: (currentPage - 1) * pageSize, 
      search: search || undefined 
    }],
  });

  const transcriptions = data?.transcriptions || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / pageSize);

  // Fetch schedules
  const { data: schedulesData } = useQuery({
    queryKey: ["/api/schedule/config", { jobType: "tiktok-transcriptions" }],
    queryFn: async () => {
      const response = await fetch("/api/schedule/config?jobType=tiktok-transcriptions");
      if (!response.ok) throw new Error("Failed to fetch schedules");
      return response.json();
    },
  });

  // Create schedule mutation
  const createScheduleMutation = useMutation({
    mutationFn: async (scheduleData: any) => {
      return await apiRequest("POST", "/api/schedule/config", scheduleData);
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
        title: "Schedule Failed",
        description: error.message || "Failed to create schedule",
        variant: "destructive",
      });
    },
  });

  // Delete schedule mutation
  const deleteScheduleMutation = useMutation({
    mutationFn: async (scheduleId: number) => {
      return await apiRequest("DELETE", `/api/schedule/config/${scheduleId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule/config"] });
      toast({
        title: "Schedule Deleted",
        description: "Auto-run schedule has been removed",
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

  const importMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/tiktok/transcriptions/import");
      return response.json();
    },
    onSuccess: (data: any) => {
      setImportReport(data);
      setShowImportReport(true);
      queryClient.invalidateQueries({ queryKey: ["/api/tiktok/transcriptions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      
      toast({
        title: "Import Started",
        description: "TikTok transcriptions import has been initiated",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Import Failed", 
        description: error.message || "Failed to start TikTok transcriptions import",
        variant: "destructive",
      });
    },
  });

  const stopImportMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/tiktok/transcriptions/stop-import");
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Import Stopped",
        description: "TikTok transcriptions import has been stopped",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Stop Failed",
        description: error.message || "Failed to stop import",
        variant: "destructive",
      });
    },
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
  };

  const handleCreateSchedule = () => {
    createScheduleMutation.mutate({
      jobType: "tiktok-transcriptions",
      weekday: scheduleWeekday === "" ? null : parseInt(scheduleWeekday),
      hour: parseInt(scheduleHour),
      minute: parseInt(scheduleMinute),
      enabled: true,
    });
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return "N/A";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatNumber = (num: number | null) => {
    if (!num) return "0";
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  return (
    <div className="container mx-auto p-6">
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-gray-600">{total} records in database</p>
        <div className="flex items-center space-x-2">
          <Button
            onClick={() => importMutation.mutate()}
            disabled={importMutation.isPending}
            className="bg-green-600 hover:bg-green-700"
          >
            <Upload className="h-4 w-4 mr-2" />
            {importMutation.isPending ? "Starting Import..." : "Run Import Transcriptions Flow"}
          </Button>
          
          <Button
            onClick={() => stopImportMutation.mutate()}
            disabled={stopImportMutation.isPending}
            variant="destructive"
          >
            <X className="h-4 w-4 mr-2" />
            {stopImportMutation.isPending ? "Stopping..." : "Stop Import"}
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
                padding: "6px 12px",
                backgroundColor: "#2563eb",
                color: "white",
                border: "none",
                borderRadius: "6px",
                fontSize: "13px",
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
                      Status: {schedule.enabled ? "Enabled" : "Disabled"}
                      {schedule.lastRun && ` • Last run: ${new Date(schedule.lastRun).toLocaleString()}`}
                    </p>
                  </div>
                  <button
                    onClick={() => deleteScheduleMutation.mutate(schedule.id)}
                    disabled={deleteScheduleMutation.isPending}
                    data-testid={`button-delete-schedule-${schedule.id}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      padding: "6px 12px",
                      backgroundColor: "#dc2626",
                      color: "white",
                      border: "none",
                      borderRadius: "6px",
                      fontSize: "13px",
                      cursor: deleteScheduleMutation.isPending ? "not-allowed" : "pointer",
                      opacity: deleteScheduleMutation.isPending ? 0.5 : 1
                    }}
                  >
                    <Trash2 style={{ width: "14px", height: "14px", marginRight: "4px" }} />
                    Delete
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Add Schedule Form */}
        {showScheduleForm && (
          <div style={{ padding: "16px", backgroundColor: "#f9fafb", borderRadius: "6px" }}>
            <div style={{ display: "flex", gap: "12px", marginBottom: "12px" }}>
              <div style={{ flex: "1" }}>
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
              <div style={{ width: "100px" }}>
                <label style={{ display: "block", fontSize: "13px", fontWeight: "500", color: "#374151", marginBottom: "4px" }}>
                  Hour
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
              <div style={{ width: "100px" }}>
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
                  {Array.from({ length: 60 }, (_, i) => i).map((minute) => (
                    <option key={minute} value={minute}>{minute.toString().padStart(2, '0')}</option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                onClick={handleCreateSchedule}
                disabled={createScheduleMutation.isPending}
                data-testid="button-create-schedule"
                style={{
                  flex: "1",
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
                {createScheduleMutation.isPending ? "Creating..." : "Create Schedule"}
              </button>
              <button
                onClick={() => setShowScheduleForm(false)}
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

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <form onSubmit={handleSearch} className="flex items-center space-x-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                type="text"
                placeholder="Search transcriptions by title or content..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button type="submit">Search</Button>
          </form>
        </CardContent>
      </Card>

      {/* Loading State */}
      {isLoading && (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
          <p className="mt-2 text-gray-600">Loading transcriptions...</p>
        </div>
      )}

      {/* Transcriptions List */}
      {!isLoading && (
        <div className="space-y-4">
          {transcriptions.map((transcription) => (
            <Card key={transcription.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start justify-between space-x-4">
                  <div className="flex-1 space-y-3">
                    {/* Title and Channel */}
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 line-clamp-2">
                        {transcription.title || `TikTok Video ${transcription.videoId}`}
                      </h3>
                      {transcription.channelName && (
                        <p className="text-sm text-gray-600 mt-1">
                          @{transcription.channelName}
                        </p>
                      )}
                    </div>

                    {/* Metadata */}
                    <div className="flex items-center space-x-6 text-sm text-gray-500">
                      {transcription.duration && (
                        <div className="flex items-center space-x-1">
                          <Clock className="h-3 w-3" />
                          <span>{formatDuration(transcription.duration)}</span>
                        </div>
                      )}
                      {transcription.viewCount !== null && (
                        <div className="flex items-center space-x-1">
                          <Eye className="h-3 w-3" />
                          <span>{formatNumber(transcription.viewCount)} views</span>
                        </div>
                      )}
                      {transcription.likeCount !== null && (
                        <div className="flex items-center space-x-1">
                          <span>❤️</span>
                          <span>{formatNumber(transcription.likeCount)}</span>
                        </div>
                      )}
                      {transcription.commentCount !== null && (
                        <div className="flex items-center space-x-1">
                          <Users className="h-3 w-3" />
                          <span>{formatNumber(transcription.commentCount)}</span>
                        </div>
                      )}
                    </div>

                    {/* Video Link */}
                    {transcription.videoId && (
                      <div className="flex items-center space-x-2">
                        <ExternalLink className="h-3 w-3 text-gray-500" />
                        <a 
                          href={transcription.videoId} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-800 text-sm truncate max-w-md"
                        >
                          {transcription.videoId}
                        </a>
                      </div>
                    )}

                    {/* Summary Preview */}
                    {transcription.summary && (
                      <div className="bg-amber-50 p-3 rounded-lg border-l-4 border-amber-400">
                        <div className="flex items-center space-x-2 mb-1">
                          <span className="text-xs font-medium text-amber-800 uppercase tracking-wide">Summary</span>
                        </div>
                        <p className="text-sm text-amber-900 line-clamp-2">
                          {transcription.summary}
                        </p>
                      </div>
                    )}

                    {/* Transcript Preview */}
                    {transcription.transcript && (
                      <div className="bg-gray-50 p-3 rounded-lg">
                        <div className="flex items-center space-x-2 mb-1">
                          <FileText className="h-3 w-3 text-gray-500" />
                          <span className="text-xs font-medium text-gray-700 uppercase tracking-wide">Transcript Preview</span>
                        </div>
                        <p className="text-sm text-gray-600 line-clamp-3">
                          {transcription.transcript}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-end space-y-2">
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
                    </div>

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
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && transcriptions.length === 0 && (
        <Card>
          <CardContent className="text-center py-12">
            <div className="text-gray-400 mb-4">
              <FileText className="h-12 w-12 mx-auto" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {search ? "No transcriptions found" : "No transcriptions available"}
            </h3>
            <p className="text-gray-600">
              {search 
                ? `No transcriptions match "${search}". Try a different search term.`
                : "TikTok transcriptions will appear here once imported and processed."
              }
            </p>
          </CardContent>
        </Card>
      )}

      {/* Pagination */}
      {!isLoading && totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-700">
            Showing <span className="font-medium">{Math.min((currentPage - 1) * pageSize + 1, total)}</span> to{' '}
            <span className="font-medium">{Math.min(currentPage * pageSize, total)}</span> of{' '}
            <span className="font-medium">{total}</span> results
          </p>
          
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(currentPage - 1)}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            
            <span className="text-sm text-gray-600">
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
      )}

      {/* Import Report Dialog */}
      <Dialog open={showImportReport} onOpenChange={setShowImportReport}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-green-600" />
              TikTok Transcriptions Import Results
            </DialogTitle>
            <DialogDescription>
              Import summary and detailed results
            </DialogDescription>
          </DialogHeader>
          
          {importReport && (
            <ScrollArea className="max-h-[60vh] pr-4">
              <div className="space-y-6">
                {/* Summary Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-blue-50 p-4 rounded-lg">
                    <div className="text-2xl font-bold text-blue-600">
                      {importReport.totalTranscriptions || 0}
                    </div>
                    <div className="text-sm text-blue-600">Total Transcriptions</div>
                  </div>
                  <div className="bg-green-50 p-4 rounded-lg">
                    <div className="text-2xl font-bold text-green-600">
                      {importReport.videosProcessed || 0}
                    </div>
                    <div className="text-sm text-green-600">Videos Processed</div>
                  </div>
                  <div className="bg-red-50 p-4 rounded-lg">
                    <div className="text-2xl font-bold text-red-600">
                      {importReport.totalErrors || 0}
                    </div>
                    <div className="text-sm text-red-600">Errors</div>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <div className="text-2xl font-bold text-gray-600">
                      {Math.round(((importReport.totalTranscriptions || 0) / (importReport.videosProcessed || 1)) * 100)}%
                    </div>
                    <div className="text-sm text-gray-600">Success Rate</div>
                  </div>
                </div>

                {/* Message */}
                {importReport.message && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <p className="text-blue-800 font-medium">{importReport.message}</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}

          <div className="flex justify-end gap-2">
            <Button 
              variant="outline" 
              onClick={() => setShowImportReport(false)}
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Transcript Modal */}
      <Dialog open={showTranscriptModal} onOpenChange={setShowTranscriptModal}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PlayCircle className="h-5 w-5 text-pink-600" />
              TikTok Transcript - {selectedTranscript?.videoId}
            </DialogTitle>
            <DialogDescription>
              Full transcript from TikTok video
            </DialogDescription>
          </DialogHeader>
          
          {selectedTranscript && (
            <ScrollArea className="max-h-[60vh] pr-4">
              <div className="space-y-4">
                {selectedTranscript.videoId && (
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <ExternalLink className="h-4 w-4 text-gray-600" />
                      <span className="font-medium text-sm">TikTok Video</span>
                    </div>
                    <a 
                      href={selectedTranscript.videoId}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800 text-sm"
                    >
                      {selectedTranscript.videoId}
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
  </div>
  );
}