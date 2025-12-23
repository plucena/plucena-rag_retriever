import { Card, CardContent } from "@/components/ui/card";
import { Activity, CheckCircle, XCircle, Clock } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

interface ImportFlow {
  id: string;
  flowType: string;
  status: string;
  startTime: string;
  endTime?: string | null;
  progressCurrent?: number | null;
  progressTotal?: number | null;
  statsProcessed?: number | null;
  statsErrors?: number | null;
  statsSuccess?: number | null;
  message?: string | null;
}

export default function Dashboard() {
  const { data: importFlows = [], isLoading } = useQuery<ImportFlow[]>({
    queryKey: ["/api/dashboard/import-flows"],
    refetchInterval: 10000,
  });

  const getFlowTypeDisplay = (type: string) => {
    const types: Record<string, string> = {
      'youtube': 'YouTube Videos',
      'tiktok': 'TikTok Videos',
      'tweets': 'Tweets',
      'tiktok-transcriptions': 'TikTok Transcriptions',
      'youtube-transcriptions': 'YouTube Transcriptions',
      'podcasts': 'Podcasts',
    };
    return types[type] || type;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-500" />;
      case 'running':
        return <Clock className="w-5 h-5 text-blue-500 animate-spin" />;
      default:
        return <Activity className="w-5 h-5 text-gray-500" />;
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

  const formatDuration = (startTime: string, endTime?: string | null) => {
    if (!endTime) return "Running...";
    const start = new Date(startTime);
    const end = new Date(endTime);
    const diffMs = end.getTime() - start.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const minutes = Math.floor(diffSec / 60);
    const seconds = diffSec % 60;
    return `${minutes}m ${seconds}s`;
  };

  return (
    <div className="space-y-8">
      {/* Recent Import Flows */}
      <Card className="bg-white shadow-sm border border-gray-200">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-800">Latest Import Runs</h3>
            <Activity className="w-5 h-5 text-gray-400" />
          </div>
          
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : importFlows.length === 0 ? (
            <div className="text-center py-8 text-gray-500">No import runs yet</div>
          ) : (
            <div className="space-y-3">
              {importFlows.map((flow) => (
                <div
                  key={flow.id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  data-testid={`import-flow-${flow.id}`}
                >
                  <div className="flex items-center flex-1">
                    {getStatusIcon(flow.status)}
                    <div className="ml-3 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-gray-800" data-testid={`flow-name-${flow.id}`}>
                          {getFlowTypeDisplay(flow.flowType)}
                        </p>
                        {getStatusBadge(flow.status)}
                      </div>
                      <div className="flex items-center gap-4 mt-1">
                        <p className="text-sm text-gray-600" data-testid={`flow-start-${flow.id}`}>
                          Started: {format(new Date(flow.startTime), "MMM d, yyyy h:mm a")}
                        </p>
                        {flow.endTime && (
                          <p className="text-sm text-gray-600" data-testid={`flow-end-${flow.id}`}>
                            Ended: {format(new Date(flow.endTime), "MMM d, yyyy h:mm a")}
                          </p>
                        )}
                      </div>
                      {flow.statsProcessed !== null && (
                        <p className="text-xs text-gray-500 mt-1">
                          Processed: {flow.statsProcessed} | Success: {flow.statsSuccess || 0} | Errors: {flow.statsErrors || 0}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-sm text-gray-500 ml-4" data-testid={`flow-duration-${flow.id}`}>
                    {formatDuration(flow.startTime, flow.endTime)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
