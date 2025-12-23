import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Upload, Search, Filter, X, Clock, Trash2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function Tweets() {
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [importResults, setImportResults] = useState<any>(null);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [scheduleWeekday, setScheduleWeekday] = useState<string>("");
  const [scheduleHour, setScheduleHour] = useState<string>("0");
  const [scheduleMinute, setScheduleMinute] = useState<string>("0");
  const itemsPerPage = 10;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch schedules
  const { data: schedulesData } = useQuery({
    queryKey: ["/api/schedule/config", { jobType: "tweets" }],
    queryFn: async () => {
      const response = await fetch("/api/schedule/config?jobType=tweets");
      if (!response.ok) throw new Error("Failed to fetch schedules");
      return response.json();
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ["/api/youtube/transcriptions", { 
      limit: itemsPerPage, 
      offset: (currentPage - 1) * itemsPerPage, 
      search,
      mediaType: 'Twitter'
    }],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('limit', itemsPerPage.toString());
      params.append('offset', ((currentPage - 1) * itemsPerPage).toString());
      params.append('mediaType', 'Twitter');
      if (search) {
        params.append('search', search);
      }
      
      const response = await fetch(`/api/youtube/transcriptions?${params.toString()}`);
      if (!response.ok) {
        throw new Error('Failed to fetch tweets');
      }
      return response.json();
    },
  });

  const importMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/tweets/import");
      return response.json();
    },
    onSuccess: (data: any) => {
      setImportResults(data);
      setShowImportDialog(true);
      queryClient.invalidateQueries({ queryKey: ["/api/youtube/transcriptions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      
      toast({
        title: "Import Completed",
        description: `Successfully imported ${data.totalTweets || 0} tweets`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Import Failed",
        description: error.message || "Failed to import tweets",
        variant: "destructive",
      });
    },
  });

  const stopImportMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/tweets/stop-import");
      return response.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Import Stopped",
        description: "Tweets import flow has been stopped successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Stop Failed",
        description: error.message || "Failed to stop tweets import",
        variant: "destructive",
      });
    },
  });

  const createScheduleMutation = useMutation({
    mutationFn: async () => {
      const scheduleData = {
        jobType: "tweets",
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

  const tweets = (data as any)?.transcriptions || [];
  const total = (data as any)?.total || 0;

  return (
    <div style={{ padding: "24px", maxWidth: "1200px", margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
        <p style={{ fontSize: "14px", color: "#6b7280", margin: "0" }}>
          {total} records in database
        </p>
        
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            onClick={() => importMutation.mutate()}
            disabled={importMutation.isPending}
            data-testid="button-import-tweets"
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "8px 16px",
              backgroundColor: "#2563eb",
              color: "white",
              border: "none",
              borderRadius: "6px",
              fontSize: "14px",
              fontWeight: "500",
              cursor: importMutation.isPending ? "not-allowed" : "pointer",
              opacity: importMutation.isPending ? 0.5 : 1
            }}
          >
            <Upload style={{ width: "16px", height: "16px", marginRight: "8px" }} />
            {importMutation.isPending ? "Importing..." : "Run Import Tweets Flow"}
          </button>
          
          <button
            onClick={() => stopImportMutation.mutate()}
            disabled={stopImportMutation.isPending}
            data-testid="button-stop-import"
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "8px 16px",
              backgroundColor: "#dc2626",
              color: "white",
              border: "none",
              borderRadius: "6px",
              fontSize: "14px",
              fontWeight: "500",
              cursor: stopImportMutation.isPending ? "not-allowed" : "pointer",
              opacity: stopImportMutation.isPending ? 0.5 : 1
            }}
          >
            <X style={{ width: "16px", height: "16px", marginRight: "8px" }} />
            {stopImportMutation.isPending ? "Stopping..." : "Stop Import"}
          </button>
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
                  {Array.from({ length: 60 }, (_, i) => (
                    <option key={i} value={i}>{i.toString().padStart(2, '0')}</option>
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

      {/* Search */}
      <div style={{ marginBottom: "24px", display: "flex", gap: "16px", alignItems: "center" }}>
        <div style={{ position: "relative", flex: "1", maxWidth: "400px" }}>
          <Search style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", width: "16px", height: "16px", color: "#9ca3af" }} />
          <input
            type="text"
            placeholder="Search tweets..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="input-search-tweets"
            style={{
              width: "100%",
              paddingLeft: "40px",
              paddingRight: "12px",
              paddingTop: "8px",
              paddingBottom: "8px",
              border: "1px solid #d1d5db",
              borderRadius: "6px",
              fontSize: "14px"
            }}
          />
        </div>
        
        <button
          data-testid="button-filter"
          style={{
            display: "inline-flex",
            alignItems: "center",
            padding: "8px 16px",
            backgroundColor: "white",
            color: "#374151",
            border: "1px solid #d1d5db",
            borderRadius: "6px",
            fontSize: "14px",
            cursor: "pointer"
          }}
        >
          <Filter style={{ width: "16px", height: "16px", marginRight: "8px" }} />
          Filter
        </button>
      </div>

      {/* Loading */}
      {isLoading && (
        <div style={{ textAlign: "center", padding: "40px" }}>
          <div style={{ display: "inline-block", width: "32px", height: "32px", border: "3px solid #f3f4f6", borderTop: "3px solid #2563eb", borderRadius: "50%", animation: "spin 1s linear infinite" }}></div>
          <p style={{ marginTop: "16px", color: "#6b7280" }}>Loading tweets...</p>
        </div>
      )}

      {/* Tweets Table */}
      {!isLoading && (
        <div style={{ backgroundColor: "white", border: "1px solid #e5e7eb", borderRadius: "8px", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead style={{ backgroundColor: "#f9fafb" }}>
              <tr>
                <th style={{ padding: "12px", textAlign: "left", fontSize: "12px", fontWeight: "600", color: "#374151", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Author
                </th>
                <th style={{ padding: "12px", textAlign: "left", fontSize: "12px", fontWeight: "600", color: "#374151", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Content
                </th>
                <th style={{ padding: "12px", textAlign: "left", fontSize: "12px", fontWeight: "600", color: "#374151", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  URL
                </th>
                <th style={{ padding: "12px", textAlign: "left", fontSize: "12px", fontWeight: "600", color: "#374151", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Posted
                </th>
              </tr>
            </thead>
            <tbody>
              {tweets.map((tweet: any, index: number) => (
                <tr key={tweet.id || index} style={{ borderTop: "1px solid #e5e7eb" }}>
                  <td style={{ padding: "12px" }} data-testid={`cell-author-${tweet.id}`}>
                    <div style={{ display: "flex", alignItems: "center" }}>
                      <div style={{ width: "32px", height: "32px", backgroundColor: "#1DA1F2", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", marginRight: "12px" }}>
                        <span style={{ color: "white", fontSize: "14px", fontWeight: "bold" }}>@</span>
                      </div>
                      <div>
                        <p style={{ fontWeight: "500", color: "#111827", margin: "0", fontSize: "14px" }} data-testid={`text-author-name-${tweet.id}`}>
                          {tweet.authorName || tweet.channelName || "Unknown"}
                        </p>
                        <p style={{ color: "#6b7280", margin: "0", fontSize: "12px" }} data-testid={`text-author-handle-${tweet.id}`}>
                          @{tweet.authorUsername || tweet.channelName || "unknown"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: "12px", maxWidth: "300px" }} data-testid={`cell-content-${tweet.id}`}>
                    <p style={{ color: "#111827", margin: "0", fontSize: "14px", lineHeight: "1.4", overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }} data-testid={`text-tweet-content-${tweet.id}`}>
                      {tweet.transcript || tweet.title || "No content available"}
                    </p>
                  </td>
                  <td style={{ padding: "12px" }} data-testid={`cell-url-${tweet.id}`}>
                    {tweet.url ? (
                      <a
                        href={tweet.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: "#1DA1F2", textDecoration: "none", fontSize: "14px" }}
                        data-testid={`link-tweet-${tweet.videoId || tweet.id}`}
                      >
                        View Tweet
                      </a>
                    ) : tweet.authorUsername && tweet.videoId ? (
                      <a
                        href={`https://twitter.com/${tweet.authorUsername}/status/${tweet.videoId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: "#1DA1F2", textDecoration: "none", fontSize: "14px" }}
                        data-testid={`link-tweet-${tweet.videoId}`}
                      >
                        View Tweet
                      </a>
                    ) : tweet.videoId && tweet.videoId.startsWith('http') ? (
                      <a
                        href={tweet.videoId}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: "#1DA1F2", textDecoration: "none", fontSize: "14px" }}
                        data-testid={`link-tweet-${tweet.videoId}`}
                      >
                        View Tweet
                      </a>
                    ) : tweet.videoId ? (
                      <a
                        href={`https://twitter.com/i/web/status/${tweet.videoId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: "#1DA1F2", textDecoration: "none", fontSize: "14px" }}
                        data-testid={`link-tweet-${tweet.videoId}`}
                      >
                        View Tweet
                      </a>
                    ) : (
                      <span style={{ color: "#9ca3af", fontSize: "14px" }} data-testid={`text-no-url-${tweet.id}`}>No URL</span>
                    )}
                  </td>
                  <td style={{ padding: "12px" }} data-testid={`cell-date-${tweet.id}`}>
                    <span style={{ color: "#6b7280", fontSize: "14px" }} data-testid={`text-tweet-date-${tweet.id}`}>
                      {tweet.uploadDate 
                        ? new Date(tweet.uploadDate).toLocaleDateString()
                        : "Unknown"
                      }
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {tweets.length === 0 && !isLoading && (
            <div style={{ padding: "40px", textAlign: "center" }} data-testid="text-no-tweets">
              <p style={{ color: "#6b7280", margin: "0" }}>No tweets found</p>
            </div>
          )}
        </div>
      )}

      {/* Pagination */}
      {total > itemsPerPage && (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "16px", marginTop: "24px" }}>
          <button
            onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            style={{
              padding: "8px 16px",
              backgroundColor: "white",
              border: "1px solid #d1d5db",
              borderRadius: "6px",
              cursor: currentPage === 1 ? "not-allowed" : "pointer",
              opacity: currentPage === 1 ? 0.5 : 1
            }}
          >
            Previous
          </button>
          
          <span style={{ color: "#6b7280", fontSize: "14px" }}>
            Page {currentPage} of {Math.ceil(total / itemsPerPage)}
          </span>
          
          <button
            onClick={() => setCurrentPage(Math.min(Math.ceil(total / itemsPerPage), currentPage + 1))}
            disabled={currentPage >= Math.ceil(total / itemsPerPage)}
            style={{
              padding: "8px 16px",
              backgroundColor: "white",
              border: "1px solid #d1d5db",
              borderRadius: "6px",
              cursor: currentPage >= Math.ceil(total / itemsPerPage) ? "not-allowed" : "pointer",
              opacity: currentPage >= Math.ceil(total / itemsPerPage) ? 0.5 : 1
            }}
          >
            Next
          </button>
        </div>
      )}

      {/* Import Results Dialog */}
      {showImportDialog && importResults && (
        <div style={{
          position: "fixed",
          top: "0",
          left: "0",
          right: "0",
          bottom: "0",
          backgroundColor: "rgba(0, 0, 0, 0.5)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: "white",
            borderRadius: "8px",
            padding: "24px",
            maxWidth: "600px",
            width: "90%",
            maxHeight: "80vh",
            overflow: "auto"
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h2 style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Import Results</h2>
              <button
                onClick={() => setShowImportDialog(false)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "24px",
                  cursor: "pointer",
                  color: "#6b7280"
                }}
              >
                ×
              </button>
            </div>
            
            <div style={{ marginBottom: "16px" }}>
              <p style={{ margin: "0", fontSize: "14px", color: "#6b7280" }}>
                Successfully imported {importResults.totalTweets || 0} tweets from {importResults.profilesProcessed || 0} profiles.
              </p>
            </div>
            
            {importResults.results && importResults.results.length > 0 && (
              <div>
                <h3 style={{ fontSize: "16px", fontWeight: "600", marginBottom: "12px" }}>Profile Details:</h3>
                {importResults.results.map((result: any, index: number) => (
                  <div key={index} style={{ border: "1px solid #e5e7eb", borderRadius: "6px", padding: "12px", marginBottom: "8px" }}>
                    <p style={{ margin: "0 0 8px 0", fontWeight: "500" }}>
                      {result.profileName || result.searchTerms}
                    </p>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "8px", fontSize: "12px" }}>
                      <div>
                        <span style={{ color: "#6b7280" }}>Found: </span>
                        <span style={{ fontWeight: "500" }}>{result.totalTweetsFound || 0}</span>
                      </div>
                      <div>
                        <span style={{ color: "#6b7280" }}>New: </span>
                        <span style={{ fontWeight: "500", color: "#059669" }}>{result.newTweetsImported || 0}</span>
                      </div>
                      <div>
                        <span style={{ color: "#6b7280" }}>Existing: </span>
                        <span style={{ fontWeight: "500" }}>{result.existingInDatabase || 0}</span>
                      </div>
                      <div>
                        <span style={{ color: "#6b7280" }}>Errors: </span>
                        <span style={{ fontWeight: "500", color: "#dc2626" }}>{result.errors || 0}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}