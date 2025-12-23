import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { RefreshCw, Play, Square, Clock, CheckCircle, XCircle, AlertCircle } from "lucide-react";

interface ImportFlow {
  id: string;
  type: 'youtube' | 'tiktok' | 'tweets' | 'tiktok-transcriptions' | 'podcasts' | 'tiktok-videos' | 'youtube-summarize' | 'podcasts-debug';
  status: 'running' | 'completed' | 'failed' | 'stopped';
  startTime: string;
  endTime?: string;
  progress?: {
    current: number;
    total: number;
    percentage: number;
  };
  stats?: {
    processed: number;
    errors: number;
    success: number;
  };
  details?: any;
  currentItem?: string;
  message?: string;
}

export default function ImportMonitor() {
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Fetch import flows every 2 seconds if auto-refresh is enabled
  const { data: importFlows = [], isLoading, refetch } = useQuery({
    queryKey: ["/api/import-flows/status"],
    refetchInterval: autoRefresh ? 2000 : false,
    retry: false,
  });

  const flows = importFlows as ImportFlow[];
  const runningFlows = flows.filter((flow: ImportFlow) => flow.status === 'running');
  const completedFlows = flows.filter((flow: ImportFlow) => flow.status === 'completed');
  const failedFlows = flows.filter((flow: ImportFlow) => flow.status === 'failed');

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'running':
        return <Play className="w-4 h-4 text-blue-500" />;
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'stopped':
        return <Square className="w-4 h-4 text-gray-500" />;
      default:
        return <AlertCircle className="w-4 h-4 text-yellow-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      running: "default",
      completed: "secondary",
      failed: "destructive",
      stopped: "outline"
    };
    return (
      <Badge variant={variants[status] || "outline"}>
        {status.toUpperCase()}
      </Badge>
    );
  };

  const getFlowTypeDisplay = (type: string) => {
    const types: Record<string, string> = {
      'youtube': 'YouTube Videos',
      'tiktok': 'TikTok Videos',
      'tweets': 'Tweets',
      'tiktok-transcriptions': 'TikTok Transcriptions',
      'tiktok-videos': 'TikTok Videos Import',
      'podcasts': 'Podcasts',
      'podcasts-debug': 'Podcasts Debug Mode',
      'youtube-summarize': 'YouTube Summarize'
    };
    return types[type] || type;
  };

  const formatDuration = (startTime: string, endTime?: string) => {
    const start = new Date(startTime);
    const end = endTime ? new Date(endTime) : new Date();
    const diffMs = end.getTime() - start.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const minutes = Math.floor(diffSec / 60);
    const seconds = diffSec % 60;
    return `${minutes}m ${seconds}s`;
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-end items-center">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={autoRefresh ? "bg-green-50 border-green-200" : ""}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${autoRefresh ? 'animate-spin text-green-600' : ''}`} />
            Auto Refresh {autoRefresh ? 'ON' : 'OFF'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh Now
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Running</p>
                <p className="text-2xl font-bold text-blue-600">{runningFlows.length}</p>
              </div>
              <Play className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Completed</p>
                <p className="text-2xl font-bold text-green-600">{completedFlows.length}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Failed</p>
                <p className="text-2xl font-bold text-red-600">{failedFlows.length}</p>
              </div>
              <XCircle className="w-8 h-8 text-red-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Flows</p>
                <p className="text-2xl font-bold text-gray-700">{flows.length}</p>
              </div>
              <Clock className="w-8 h-8 text-gray-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active Flows */}
      {runningFlows.length > 0 && (
        <div>
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Play className="w-5 h-5 text-blue-500" />
            Currently Running ({runningFlows.length})
          </h2>
          <div className="grid gap-4">
            {runningFlows.map((flow: ImportFlow) => (
              <Card key={flow.id} className="border-blue-200 bg-blue-50">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      {getStatusIcon(flow.status)}
                      {getFlowTypeDisplay(flow.type)}
                    </CardTitle>
                    {getStatusBadge(flow.status)}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {flow.progress && (
                    <div>
                      <div className="flex justify-between text-sm mb-2">
                        <span>Progress: {flow.progress.current} / {flow.progress.total}</span>
                        <span>{flow.progress.percentage}%</span>
                      </div>
                      <Progress value={flow.progress.percentage} className="h-2" />
                    </div>
                  )}
                  
                  {flow.currentItem && (
                    <div className="text-sm">
                      <span className="text-gray-600">Current: </span>
                      <span className="font-medium">{flow.currentItem}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-center text-sm text-gray-600">
                    <span>Started: {new Date(flow.startTime).toLocaleTimeString()}</span>
                    <span>Duration: {formatDuration(flow.startTime)}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Recent Completed/Failed Flows */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Recent Activity</h2>
        <div className="grid gap-4">
          {flows.slice(0, 10).map((flow: ImportFlow) => (
            <Card key={flow.id} className={
              flow.status === 'running' ? 'border-blue-200 bg-blue-50' :
              flow.status === 'completed' ? 'border-green-200 bg-green-50' :
              flow.status === 'failed' ? 'border-red-200 bg-red-50' :
              'border-gray-200 bg-gray-50'
            }>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    {getStatusIcon(flow.status)}
                    {getFlowTypeDisplay(flow.type)}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    {getStatusBadge(flow.status)}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">Duration</p>
                    <p className="font-medium">{formatDuration(flow.startTime, flow.endTime)}</p>
                  </div>
                  
                  {flow.stats && (
                    <>
                      <div>
                        <p className="text-sm text-gray-600">Processed</p>
                        <p className="font-medium text-blue-600">{flow.stats.processed}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Success Rate</p>
                        <p className="font-medium text-green-600">
                          {flow.stats.processed > 0 ? Math.round((flow.stats.success / flow.stats.processed) * 100) : 0}%
                        </p>
                      </div>
                    </>
                  )}
                </div>

                {flow.message && (
                  <div className="mt-3 p-2 bg-white rounded border">
                    <p className="text-sm">{flow.message}</p>
                  </div>
                )}

                {flow.details?.debugResults && (
                  <div className="mt-3 p-3 bg-yellow-50 rounded border border-yellow-200">
                    <p className="text-sm font-semibold mb-2 text-yellow-800">🔍 Debug Results (Raw RSS Data)</p>
                    <div className="space-y-4 max-h-96 overflow-y-auto">
                      {flow.details.debugResults.map((feed: any, feedIdx: number) => (
                        <div key={feedIdx} className="bg-white p-3 rounded border">
                          <p className="font-medium text-sm mb-2">{feed.feedName}</p>
                          {feed.debugSamples && feed.debugSamples.length > 0 && (
                            <div className="space-y-3">
                              {feed.debugSamples.map((sample: any, sampleIdx: number) => (
                                <div key={sampleIdx} className="text-xs space-y-3 border-l-2 border-yellow-400 pl-3">
                                  <p className="font-semibold text-gray-900">Episode: {sample.title}</p>
                                  <p className="text-gray-600 font-mono text-xs">video_id: {sample.videoId}</p>
                                  
                                  <div>
                                    <p className="text-gray-600 font-medium mb-1">📄 Raw RSS Fields (with HTML):</p>
                                    {sample.rawFields.contentEncoded && (
                                      <div className="mt-1">
                                        <span className="text-purple-600 font-mono">contentEncoded: </span>
                                        <pre className="text-gray-700 whitespace-pre-wrap break-all bg-red-50 p-2 rounded mt-1 border border-red-200">{sample.rawFields.contentEncoded}</pre>
                                      </div>
                                    )}
                                    {sample.rawFields.description && (
                                      <div className="mt-1">
                                        <span className="text-purple-600 font-mono">description: </span>
                                        <pre className="text-gray-700 whitespace-pre-wrap break-all bg-red-50 p-2 rounded mt-1 border border-red-200">{sample.rawFields.description}</pre>
                                      </div>
                                    )}
                                    {sample.rawFields.summary && (
                                      <div className="mt-1">
                                        <span className="text-purple-600 font-mono">summary: </span>
                                        <pre className="text-gray-700 whitespace-pre-wrap break-all bg-red-50 p-2 rounded mt-1 border border-red-200">{sample.rawFields.summary}</pre>
                                      </div>
                                    )}
                                  </div>
                                  
                                  {sample.cleanedFields && (
                                    <div>
                                      <p className="text-green-600 font-medium mb-1">✅ Cleaned Fields (HTML stripped, ready for DB):</p>
                                      {sample.cleanedFields.transcript && (
                                        <div className="mt-1">
                                          <span className="text-green-600 font-mono">Cleaned Transcript: </span>
                                          <span className="text-xs text-gray-500">
                                            ({sample.transcriptLength?.raw || 0} chars → {sample.transcriptLength?.cleaned || 0} chars)
                                          </span>
                                          <pre className="text-gray-900 whitespace-pre-wrap break-all bg-green-50 p-2 rounded mt-1 border border-green-200">{sample.cleanedFields.transcript}</pre>
                                        </div>
                                      )}
                                      {sample.cleanedFields.summary && (
                                        <div className="mt-1">
                                          <span className="text-green-600 font-mono">Cleaned Summary: </span>
                                          <pre className="text-gray-900 whitespace-pre-wrap break-all bg-green-50 p-2 rounded mt-1 border border-green-200">{sample.cleanedFields.summary}</pre>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-between items-center mt-3 text-xs text-gray-500">
                  <span>Started: {new Date(flow.startTime).toLocaleString()}</span>
                  {flow.endTime && <span>Ended: {new Date(flow.endTime).toLocaleString()}</span>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {!isLoading && flows.length === 0 && (
        <Card>
          <CardContent className="text-center py-12">
            <Clock className="w-12 h-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Import Flows</h3>
            <p className="text-gray-600">
              Import flows will appear here when they are started from other pages.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}