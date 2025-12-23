import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import DataTable from "@/components/tables/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Filter, Database, RefreshCw, Clock, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function Podcasts() {
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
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
    queryKey: ["/api/schedule/config", { jobType: "podcasts" }],
    queryFn: async () => {
      const response = await fetch("/api/schedule/config?jobType=podcasts");
      if (!response.ok) throw new Error("Failed to fetch schedules");
      return response.json();
    },
  });

  const { data, isLoading } = useQuery({
    queryKey: ["/api/podcasts", { 
      limit: itemsPerPage, 
      offset: (currentPage - 1) * itemsPerPage, 
      search 
    }],
  });

  // Podcast import mutation
  const importPodcastsMutation = useMutation({
    mutationFn: async (debugMode: boolean = false) => {
      return fetch("/api/podcasts/import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ debug: debugMode }),
      }).then(res => res.json());
    },
    onSuccess: (data: any) => {
      // Show detailed results in console for debugging
      console.log("Import results:", data);
      
      if (data.debugMode) {
        // In debug mode, show different message
        toast({
          title: "Debug Mode Completed",
          description: `Analyzed ${data.totalEpisodes} episodes from ${data.feedsProcessed} feeds. Check Import Monitor for details.`,
          variant: "default",
        });
      } else {
        // Calculate totals
        const totalNew = data.results?.reduce((sum: number, result: any) => sum + (result.newEpisodesImported || 0), 0) || 0;
        const totalSkipped = data.results?.reduce((sum: number, result: any) => sum + (result.skippedDuplicates || 0), 0) || 0;
        const totalExisting = data.results?.reduce((sum: number, result: any) => sum + (result.existingInDatabase || 0), 0) || 0;

        // Show detailed toast with summary
        toast({
          title: "Import Completed Successfully",
          description: `Imported ${totalNew} new episodes, skipped ${totalSkipped} duplicates. Total episodes in database: ${totalExisting + totalNew}.`,
          variant: "default",
        });
      }

      // Set detailed results for display
      setImportResults(data);
      setShowImportResults(true);
      queryClient.invalidateQueries({ queryKey: ["/api/podcasts"] });
    },
    onError: (error: any) => {
      toast({
        title: "Import Failed",
        description: error.message || "Failed to import podcasts from RSS feeds",
        variant: "destructive",
      });
    },
  });

  const createScheduleMutation = useMutation({
    mutationFn: async () => {
      const scheduleData = {
        jobType: "podcasts",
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

  const handleImportPodcasts = (debugMode: boolean = false) => {
    importPodcastsMutation.mutate(debugMode);
  };

  const columns = [
    {
      key: "channelName",
      label: "Channel",
      render: (podcast: any) => (
        <div className="flex items-center">
          <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center mr-3">
            <i className="fas fa-podcast text-purple-500"></i>
          </div>
          <div>
            <p className="font-medium text-gray-900">{podcast.channelName || "Unknown Channel"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "title",
      label: "Episode",
      render: (podcast: any) => (
        <div>
          <p className="font-medium text-gray-900 line-clamp-1">{podcast.title}</p>
          <p className="text-sm text-gray-500 line-clamp-2">
            {podcast.summary || "No description available"}
          </p>
        </div>
      ),
    },
    {
      key: "url",
      label: "Link",
      render: (podcast: any) => (
        podcast.url ? (
          <a 
            href={podcast.url} 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-800 text-sm"
          >
            Listen
          </a>
        ) : (
          <span className="text-gray-400 text-sm">No link</span>
        )
      ),
    },
    {
      key: "videoId",
      label: "Episode ID",
      render: (podcast: any) => (
        <span className="text-sm text-gray-500 font-mono">
          {podcast.videoId ? podcast.videoId.substring(0, 20) + '...' : 'N/A'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-600">
          {(data as any)?.total || 0} records in database
        </p>
        <div className="flex gap-2">
          {/* Debug Mode button hidden per user request */}
          {/* <Button 
            onClick={() => handleImportPodcasts(true)}
            disabled={importPodcastsMutation.isPending}
            variant="outline"
            data-testid="button-debug-import"
          >
            {importPodcastsMutation.isPending ? (
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Database className="w-4 h-4 mr-2" />
            )}
            Debug Mode (No DB Insert)
          </Button> */}
          <Button 
            onClick={() => handleImportPodcasts(false)}
            disabled={importPodcastsMutation.isPending}
            variant="default"
            data-testid="button-import-podcasts"
          >
            {importPodcastsMutation.isPending ? (
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Database className="w-4 h-4 mr-2" />
            )}
            {importPodcastsMutation.isPending ? "Importing..." : "Run Import Podcasts Flow"}
          </Button>
        </div>
      </div>

      {/* Auto-Run Schedule Configuration */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-blue-600" />
            <CardTitle className="text-lg">Auto-Run Schedule</CardTitle>
          </div>
          {!showScheduleForm && (
            <Button
              onClick={() => setShowScheduleForm(true)}
              size="sm"
              data-testid="button-add-schedule"
            >
              Add Schedule
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Existing Schedules */}
          {schedulesData && schedulesData.length > 0 && (
            <div className="space-y-2">
              {schedulesData.map((schedule: any) => {
                const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
                const weekdayDisplay = schedule.weekday !== null ? weekdayNames[schedule.weekday] : "Every day";
                const timeDisplay = `${schedule.hour.toString().padStart(2, '0')}:${schedule.minute.toString().padStart(2, '0')}`;
                
                return (
                  <div key={schedule.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-900">
                        {weekdayDisplay} at {timeDisplay}
                      </p>
                      <p className="text-sm text-gray-600">
                        Status: {schedule.enabled ? "Enabled" : "Disabled"}
                        {schedule.lastRun && ` • Last run: ${new Date(schedule.lastRun).toLocaleString()}`}
                      </p>
                    </div>
                    <Button
                      onClick={() => deleteScheduleMutation.mutate(schedule.id)}
                      disabled={deleteScheduleMutation.isPending}
                      size="sm"
                      variant="destructive"
                      data-testid={`button-delete-schedule-${schedule.id}`}
                    >
                      <Trash2 className="w-4 h-4 mr-1" />
                      Delete
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add Schedule Form */}
          {showScheduleForm && (
            <div className="p-4 bg-gray-50 rounded-lg space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Weekday (optional)
                  </label>
                  <select
                    value={scheduleWeekday}
                    onChange={(e) => setScheduleWeekday(e.target.value)}
                    data-testid="select-weekday"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Hour
                  </label>
                  <select
                    value={scheduleHour}
                    onChange={(e) => setScheduleHour(e.target.value)}
                    data-testid="select-hour"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {Array.from({ length: 24 }, (_, i) => (
                      <option key={i} value={i}>{i.toString().padStart(2, '0')}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Minute
                  </label>
                  <select
                    value={scheduleMinute}
                    onChange={(e) => setScheduleMinute(e.target.value)}
                    data-testid="select-minute"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {Array.from({ length: 60 }, (_, i) => (
                      <option key={i} value={i}>{i.toString().padStart(2, '0')}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => createScheduleMutation.mutate()}
                  disabled={createScheduleMutation.isPending}
                  data-testid="button-save-schedule"
                >
                  {createScheduleMutation.isPending ? "Saving..." : "Save Schedule"}
                </Button>
                <Button
                  onClick={() => {
                    setShowScheduleForm(false);
                    setScheduleWeekday("");
                    setScheduleHour("0");
                    setScheduleMinute("0");
                  }}
                  variant="outline"
                  data-testid="button-cancel-schedule"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center space-x-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search podcasts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button variant="outline">
          <Filter className="w-4 h-4 mr-2" />
          Filter
        </Button>
      </div>

      <DataTable
        data={(data as any)?.podcasts || []}
        columns={columns}
        isLoading={isLoading}
        total={(data as any)?.total || 0}
        currentPage={currentPage}
        itemsPerPage={itemsPerPage}
        onPageChange={setCurrentPage}
        platform="podcasts"
      />



      {/* Import Results Modal */}
      <Dialog open={showImportResults} onOpenChange={setShowImportResults}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Database className="w-5 h-5" />
              Podcast Import Report
            </DialogTitle>
            <DialogDescription>
              Detailed results from the podcast RSS feed import process
            </DialogDescription>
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
                        {importResults.totalEpisodes || 0}
                      </div>
                      <div className="text-sm text-gray-600">New Episodes</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-600">
                        {importResults.results?.reduce((sum: number, r: any) => sum + (r.skippedDuplicates || 0), 0) || 0}
                      </div>
                      <div className="text-sm text-gray-600">Skipped Duplicates</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-orange-600">
                        {importResults.feedsProcessed || 0}
                      </div>
                      <div className="text-sm text-gray-600">Feeds Processed</div>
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

              {/* Detailed Feed Results */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Feed Details</CardTitle>
                  <CardDescription>
                    Detailed breakdown for each podcast feed
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {importResults.results?.map((result: any, index: number) => (
                      <div key={index} className="border rounded-lg p-4 space-y-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-semibold text-gray-900">
                              {result.feedTitle || result.feedName}
                            </h4>
                            <p className="text-sm text-gray-500 truncate max-w-md">
                              {result.feedUrl}
                            </p>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-medium text-green-600">
                              +{result.newEpisodesImported || 0} new
                            </div>
                            <div className="text-xs text-gray-500">
                              {result.skippedDuplicates || 0} duplicates
                            </div>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-4 gap-2 text-sm">
                          <div>
                            <div className="font-medium">{result.totalEpisodesInRSS || 0}</div>
                            <div className="text-gray-500 text-xs">In RSS Feed</div>
                          </div>
                          <div>
                            <div className="font-medium">{result.existingInDatabase || 0}</div>
                            <div className="text-gray-500 text-xs">Already in DB</div>
                          </div>
                          <div>
                            <div className="font-medium text-green-600">{result.newEpisodesImported || 0}</div>
                            <div className="text-gray-500 text-xs">Newly Imported</div>
                          </div>
                          <div>
                            <div className="font-medium text-red-600">{result.errors || 0}</div>
                            <div className="text-gray-500 text-xs">Errors</div>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        {result.totalEpisodesInRSS > 0 && (
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                              className="bg-green-600 h-2 rounded-full" 
                              style={{
                                width: `${((result.existingInDatabase + result.newEpisodesImported) / result.totalEpisodesInRSS) * 100}%`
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
                          <div className="font-medium text-red-800">{error.feedName}</div>
                          <div className="text-sm text-red-600">{error.error}</div>
                          <div className="text-xs text-gray-500">{error.feedUrl}</div>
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
