import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { TrendingUp, Loader2, Bot, Video, BarChart3, Save } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { TikTokTopicModal } from "@/components/tiktok-topic-modal";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface TiktokTranscription {
  videourl: string;
  title: string | null;
  description: string | null;
  transcription: string | null;
}

export default function TiktokTranscriptionsPage() {
  const [isTikTokTopicModalOpen, setIsTikTokTopicModalOpen] = useState(false);
  const [selectedTikTokTopic, setSelectedTikTokTopic] = useState<any>(null);
  const [selectedTopicIndex, setSelectedTopicIndex] = useState<number>(-1);
  const [selectedWeek, setSelectedWeek] = useState<string>("");
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());
  const [analysisData, setAnalysisData] = useState<Map<number, string>>(
    new Map(),
  );
  const [loadingAnalysis, setLoadingAnalysis] = useState<Set<number>>(
    new Set(),
  );
  const [savingData, setSavingData] = useState(false);
  const { toast } = useToast();

  // Helper function to get ISO week number
  const getISOWeek = (date: Date) => {
    const target = new Date(date.valueOf());
    const dayNr = (date.getDay() + 6) % 7;
    target.setDate(target.getDate() - dayNr + 3);
    const firstThursday = target.valueOf();
    target.setMonth(0, 1);
    if (target.getDay() !== 4) {
      target.setMonth(0, 1 + ((4 - target.getDay() + 7) % 7));
    }
    return 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);
  };

  // Generate available weeks - only weeks with actual TikTok data (35, 36)
  const availableWeeks = [
    {
      value: "2025-36",
      label: "Week 36 (9/1)",
    },
    {
      value: "2025-35",
      label: "Week 35 (8/25)",
    },
  ];

  // Set default week
  useEffect(() => {
    if (availableWeeks.length > 0 && !selectedWeek) {
      setSelectedWeek(availableWeeks[0].value);
    }
  }, [availableWeeks, selectedWeek]);

  // Fetch TikTok weekly trending data
  const {
    data: tikTokTrendingData,
    isLoading: tikTokTrendingLoading,
    error: tikTokTrendingError,
  } = useQuery({
    queryKey: [
      "/api/tiktok-trending-analysis-weekly",
      "tiktok-transcriptions",
      selectedWeek,
    ],
    queryFn: async () => {
      if (!selectedWeek) return null;

      const [year, week] = selectedWeek.split("-").map(Number);
      const response = await fetch("/proxy/tiktok-trending-analysis-weekly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          n_topics: 50,
          max_features: 5000,
          start_week: week,
          start_year: year,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Failed to fetch TikTok weekly trending analysis: ${response.status} ${errorText.substring(0, 100)}`,
        );
      }

      const data = await response.json();

      // Extract topics from weekly_results structure
      let topics = null;
      let weekInfo = null;

      if (data.weekly_results) {
        const weekKey = `${year}-W${week}`;
        if (data.weekly_results[weekKey]) {
          const weekData = data.weekly_results[weekKey];
          if (weekData.topics) {
            topics = weekData.topics;
            weekInfo = weekData.week_info || weekKey;
          }
        } else {
          // Fallback: use first available week
          const availableWeeks = Object.keys(data.weekly_results);
          if (availableWeeks.length > 0) {
            const firstWeek = availableWeeks[0];
            const weekData = data.weekly_results[firstWeek];
            if (weekData && weekData.topics) {
              topics = weekData.topics;
              weekInfo = weekData.week_info || firstWeek;
            }
          }
        }
      }

      return {
        topics: topics || [],
        week_info: weekInfo,
        success: data.success,
        originalData: data,
      };
    },
    enabled: !!selectedWeek,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    staleTime: 0, // No cache - always fetch fresh data
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    meta: {
      onError: (error: any) =>
        console.error("TikTok weekly trending query error:", error),
    },
  });

  const handleTikTokTopicClick = (topic: any, topicIndex: number) => {
    setSelectedTikTokTopic(topic);
    setSelectedTopicIndex(topicIndex);
    setIsTikTokTopicModalOpen(true);
  };

  const toggleRowExpansion = (index: number, topic: any) => {
    const newExpandedRows = new Set(expandedRows);
    if (newExpandedRows.has(index)) {
      newExpandedRows.delete(index);
    } else {
      newExpandedRows.add(index);
      // Trigger AI analysis when expanding for the first time
      if (!analysisData.has(index)) {
        generateAnalysis(index, topic);
      }
    }
    setExpandedRows(newExpandedRows);
  };

  const generateAnalysis = async (index: number, topic: any) => {
    setLoadingAnalysis((prev) => new Set(prev).add(index));

    try {
      // Build analysis query similar to AskMyBotWithTikTok
      const keywords = topic.top_keywords || topic.keywords || [];
      const mainKeywords = keywords
        .map((k: any) => (typeof k === "string" ? k : k.word || k))
        .slice(0, 5)
        .join(", ");

      let query = `show me trends in 1024 characters. format it on news style with a title`;

      const relatedVideos = topic.related_videos;
      if (
        relatedVideos &&
        Array.isArray(relatedVideos) &&
        relatedVideos.length > 0
      ) {
        query += `\n\nBased on ${relatedVideos.length} TikTok videos related to this trend:\n`;

        const limitedVideos = relatedVideos.slice(0, 4);
        limitedVideos.forEach((video: any, vidIndex: number) => {
          query += `\nVideo ${vidIndex + 1}: ${video.title || "Untitled"}\n`;
          query += `Confidence: ${(video.confidence * 100).toFixed(1)}%\n`;
          if (video.url) {
            query += `URL: ${video.url}\n`;
          }
          query += "\n";
        });

        query += `\nAnalyze what trends and patterns you can identify from these ${relatedVideos.length} TikTok videos related to: ${mainKeywords}`;
      } else {
        query += `\n\nNo related videos found for this trend. Provide general analysis of these trending keywords: ${mainKeywords}`;
      }

      const response = await fetch("/api/gemini/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: query }),
      });

      if (!response.ok) throw new Error("Failed to get analysis");

      const data = await response.json();
      setAnalysisData((prev) =>
        new Map(prev).set(index, data.content || "Analysis not available"),
      );
    } catch (error) {
      console.error("Analysis error:", error);
      setAnalysisData((prev) =>
        new Map(prev).set(
          index,
          "Failed to generate analysis. Please try again.",
        ),
      );
    } finally {
      setLoadingAnalysis((prev) => {
        const newSet = new Set(prev);
        newSet.delete(index);
        return newSet;
      });
    }
  };

  const saveToReports = async () => {
    if (!tikTokTrendingData?.topics || !selectedWeek) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No data available to save or week not selected"
      });
      return;
    }

    setSavingData(true);
    
    try {
      let savedCount = 0;
      
      for (let index = 0; index < tikTokTrendingData.topics.length; index++) {
        const topic = tikTokTrendingData.topics[index];
        
        // Only save topics that have been analyzed (have analysis data)
        if (!analysisData.has(index)) {
          continue;
        }
        
        const analysisContent = analysisData.get(index) || '';
        const headerMatch = analysisContent.match(/^\*\*(.*?)\*\*/);
        const header = headerMatch ? headerMatch[1].trim() : null;
        const article = header ? analysisContent.replace(/^\*\*.*?\*\*\s*/, '').trim() : analysisContent;
        
        // Format keywords
        const keywords = topic.top_keywords || topic.keywords || [];
        const formattedKeywords = keywords.map((k: any) => 
          typeof k === 'string' ? k : (k.word || k)
        );
        
        // Format source list
        const sourcelist = topic.related_videos ? topic.related_videos.map((video: any) => ({
          video_id: video.video_id || '',
          title: video.title || `TikTok Video ${video.video_id || ''}`,
          url: video.url || ''
        })) : [];
        
        const newsData = {
          social_media_name: 'TikTok',
          week_year: selectedWeek,
          keywords: formattedKeywords,
          article: article,
          header: header,
          sourcelist: sourcelist
        };
        
        await apiRequest('POST', '/api/news', newsData);
        
        savedCount++;
      }
      
      toast({
        title: "Success",
        description: `Saved ${savedCount} trending topics to reports`
      });
      
    } catch (error) {
      console.error('Error saving to reports:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save trending topics to reports"
      });
    } finally {
      setSavingData(false);
    }
  };

  // Don't return early on error - show trending topics even if main data fails

  return (
    <>
      <div className="bg-white">
        <div className="flex items-center justify-between p-6 bg-white border-b">
          <h1 className="text-2xl font-bold">TikTok Trending Topics</h1>
        </div>

        {/* TikTok Weekly Trending Topics Section */}
        <div className="p-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">
                  TikTok Weekly Trending Topics by MyAlgorithm V.0.1
                </h3>
                {tikTokTrendingLoading && (
                  <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                )}
                {tikTokTrendingError && (
                  <span className="text-red-500 text-sm ml-2">Error loading</span>
                )}
              </div>
              <Button
                onClick={saveToReports}
                disabled={savingData || !tikTokTrendingData?.topics || analysisData.size === 0}
                className="bg-green-600 hover:bg-green-700"
                size="sm"
              >
                {savingData ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save to Reports ({analysisData.size})
                  </>
                )}
              </Button>
            </div>

            <Tabs
              value={selectedWeek}
              onValueChange={setSelectedWeek}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-2 mb-6">
                {availableWeeks.map((week) => (
                  <TabsTrigger
                    key={week.value}
                    value={week.value}
                    className="text-xs px-2"
                  >
                    {week.label}
                  </TabsTrigger>
                ))}
              </TabsList>

              {availableWeeks.map((week) => (
                <TabsContent
                  key={week.value}
                  value={week.value}
                  className="mt-0"
                >
                  {tikTokTrendingLoading ? (
                    <div className="flex items-center justify-center py-20">
                      <div className="text-center">
                        <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4 text-pink-500" />
                        <p className="text-gray-600">
                          Loading trending topics for {week.label}...
                        </p>
                      </div>
                    </div>
                  ) : tikTokTrendingData?.topics &&
                    Array.isArray(tikTokTrendingData.topics) &&
                    tikTokTrendingData.topics.length > 0 ? (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-16">#</TableHead>
                            <TableHead>Topic Keywords</TableHead>
                            <TableHead className="w-24">Videos</TableHead>
                            <TableHead className="w-32">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {tikTokTrendingData.topics.map(
                            (topic: any, index: number) => {
                              const videoCount =
                                topic.related_videos?.length || 0;
                              const hasVideos = videoCount > 0;

                              // Get keywords from either format
                              const keywords =
                                topic.top_keywords &&
                                Array.isArray(topic.top_keywords)
                                  ? topic.top_keywords
                                  : topic.keywords &&
                                      Array.isArray(topic.keywords)
                                    ? topic.keywords.map((k: any) =>
                                        typeof k === "string" ? k : k.word || k,
                                      )
                                    : [];

                              return (
                                <TableRow
                                  key={index}
                                  className="hover:bg-gray-50"
                                >
                                  <TableCell className="font-medium">
                                    {index + 1}
                                  </TableCell>
                                  <TableCell>
                                    <div className="space-y-2">
                                      {/* Keywords Section */}
                                      <div
                                        className="flex flex-wrap gap-1 cursor-pointer hover:bg-gray-100 p-2 -m-2 rounded transition-colors"
                                        onClick={() =>
                                          toggleRowExpansion(index, topic)
                                        }
                                        title="Click to expand/collapse video details"
                                      >
                                        {keywords.length > 0 ? (
                                          keywords
                                            .slice(0, 5)
                                            .map(
                                              (keyword: string, i: number) => (
                                                <Badge
                                                  key={i}
                                                  variant={
                                                    i === 0
                                                      ? "default"
                                                      : "secondary"
                                                  }
                                                  className="text-xs hover:opacity-80"
                                                >
                                                  {keyword}
                                                </Badge>
                                              ),
                                            )
                                        ) : (
                                          <span className="text-gray-500 text-sm">
                                            No keywords
                                          </span>
                                        )}
                                        <span className="text-xs text-gray-400 ml-2">
                                          {expandedRows.has(index) ? "▼" : "▶"}
                                        </span>
                                      </div>

                                      {/* Expanded Content */}
                                      {expandedRows.has(index) && (
                                        <div className="mt-3 pt-3 border-t border-gray-200 space-y-4">
                                          {/* AI Trends Analysis */}
                                          <div>
                                            <div className="flex items-center gap-2 mb-2">
                                              <BarChart3 className="w-4 h-4 text-blue-600" />
                                              <h4 className="text-sm font-medium text-gray-700">
                                                Trends Analysis
                                              </h4>
                                            </div>
                                            <div className="bg-blue-50 rounded-lg p-3">
                                              {loadingAnalysis.has(index) ? (
                                                <div className="flex items-center gap-2">
                                                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                                                  <span className="text-sm text-gray-600">
                                                    Analyzing trends...
                                                  </span>
                                                </div>
                                              ) : analysisData.has(index) ? (
                                                <div className="space-y-3">
                                                  {(() => {
                                                    const content = analysisData.get(index) || '';
                                                    const headerMatch = content.match(/^\*\*(.*?)\*\*/);
                                                    const header = headerMatch ? headerMatch[1].trim() : null;
                                                    const article = header ? content.replace(/^\*\*.*?\*\*\s*/, '').trim() : content;
                                                    
                                                    return (
                                                      <>
                                                        {header && (
                                                          <div className="bg-blue-100 border-l-4 border-blue-500 p-2 rounded">
                                                            <h5 className="font-semibold text-blue-800 text-sm">
                                                              {header}
                                                            </h5>
                                                          </div>
                                                        )}
                                                        <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">
                                                          {article}
                                                        </div>
                                                      </>
                                                    );
                                                  })()}
                                                </div>
                                              ) : (
                                                <div className="text-sm text-gray-500">
                                                  Analysis will be generated
                                                  when expanded
                                                </div>
                                              )}
                                            </div>
                                          </div>

                                          {/* Source List */}
                                          <div>
                                            <div className="flex items-center gap-2 mb-2">
                                              <Video className="w-4 h-4 text-pink-600" />
                                              <h4 className="text-sm font-medium text-gray-700">
                                                Source List (
                                                {topic.related_videos?.length ||
                                                  0}
                                                )
                                              </h4>
                                            </div>
                                            {topic.related_videos &&
                                            topic.related_videos.length > 0 ? (
                                              <div className="space-y-2">
                                                {topic.related_videos
                                                  .slice(0, 3)
                                                  .map(
                                                    (
                                                      video: any,
                                                      videoIndex: number,
                                                    ) => (
                                                      <div
                                                        key={videoIndex}
                                                        className="border rounded p-2 bg-gray-50"
                                                      >
                                                        <div className="flex items-start gap-2">
                                                          <Video className="w-4 h-4 text-pink-600 mt-0.5 flex-shrink-0" />
                                                          <div className="flex-1 min-w-0">
                                                            <p className="text-sm font-medium text-gray-900 truncate">
                                                              {video.title ||
                                                                `Video ${videoIndex + 1}`}
                                                            </p>
                                                            <div className="flex items-center gap-2 mt-1">
                                                              <Badge
                                                                variant="outline"
                                                                className="text-xs"
                                                              >
                                                                {(
                                                                  video.confidence *
                                                                  100
                                                                ).toFixed(1)}
                                                                % match
                                                              </Badge>
                                                              {video.url && (
                                                                <a
                                                                  href={
                                                                    video.url
                                                                  }
                                                                  target="_blank"
                                                                  rel="noopener noreferrer"
                                                                  className="text-xs text-blue-600 hover:text-blue-800 underline"
                                                                >
                                                                  Watch
                                                                </a>
                                                              )}
                                                            </div>
                                                          </div>
                                                        </div>
                                                      </div>
                                                    ),
                                                  )}
                                                {topic.related_videos.length >
                                                  3 && (
                                                  <p className="text-xs text-gray-500 mt-2">
                                                    ... and{" "}
                                                    {topic.related_videos
                                                      .length - 3}{" "}
                                                    more videos
                                                  </p>
                                                )}
                                              </div>
                                            ) : (
                                              <p className="text-sm text-gray-500 bg-gray-50 rounded p-2">
                                                No related videos found
                                              </p>
                                            )}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </TableCell>
                                  <TableCell>
                                    {hasVideos ? (
                                      <div className="flex items-center gap-1">
                                        <Video className="w-4 h-4 text-pink-600" />
                                        <span className="font-medium">
                                          {videoCount}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="text-gray-400">0</span>
                                    )}
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex gap-2">
                                      {hasVideos && (
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() =>
                                            handleTikTokTopicClick(topic, index)
                                          }
                                          className="h-7 text-xs"
                                        >
                                          View Videos
                                        </Button>
                                      )}
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => {
                                          const topicText = keywords
                                            .slice(0, 3)
                                            .join(", ");
                                          window.location.href = `/ask-mybot?q=${encodeURIComponent(`Analyze TikTok trend: ${topicText}`)}`;
                                        }}
                                        className="h-7 text-xs"
                                      >
                                        <Bot className="w-3 h-3 mr-1" />
                                        Ask MyBot
                                      </Button>
                                    </div>
                                  </TableCell>
                                </TableRow>
                              );
                            },
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  ) : (
                    <div className="text-center text-gray-500 py-8">
                      <TrendingUp className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                      <h3 className="text-lg font-medium mb-2">
                        No TikTok trending data for {week.label}
                      </h3>
                      <p className="text-sm">Try selecting a different week</p>
                    </div>
                  )}
                </TabsContent>
              ))}
            </Tabs>
          </div>
        </div>
      </div>

      {/* TikTok Topic Modal */}
      <TikTokTopicModal
        isOpen={isTikTokTopicModalOpen}
        onClose={() => {
          setIsTikTokTopicModalOpen(false);
          setSelectedTikTokTopic(null);
          setSelectedTopicIndex(-1);
        }}
        topic={selectedTikTokTopic}
        topicIndex={selectedTopicIndex}
      />
    </>
  );
}
