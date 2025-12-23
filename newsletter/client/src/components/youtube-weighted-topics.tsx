import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Bot,
  Video,
  ChevronLeft,
  ChevronRight,
  FileText,
  ExternalLink,
  Loader2,
  ChevronDown,
  ChevronUp,
  Save,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { AskMyBotModal } from "@/components/ask-mybot-modal";
import { apiRequest } from "@/lib/queryClient";

interface YouTubeTopic {
  topic_id?: number;
  top_keywords?: string[];
  keywords?: any[];
  related_videos?: any[];
  weight?: number;
}

interface YouTubeWeightedTopicsProps {
  topics: YouTubeTopic[];
  onTopicClick: (topic: any) => void;
  loading?: boolean;
  handleViewTranscription: (data: any) => void;
  selectedWeek?: string;
}

// Helper function to get color based on video count and keywords
const getColorFromTopic = (topic: YouTubeTopic, maxVideos: number) => {
  const videoCount = topic.related_videos?.length || 0;
  const hasKeywords =
    (topic.top_keywords && topic.top_keywords.length > 0) ||
    (topic.keywords && topic.keywords.length > 0);

  if (!hasKeywords && videoCount === 0) {
    return "bg-gray-200 text-gray-500"; // Empty/no data
  }

  // Calculate intensity based on video count
  const intensity = maxVideos > 0 ? Math.min(1, videoCount / maxVideos) : 0.5;

  if (intensity > 0.8) return "bg-red-600 text-white"; // High activity - red (YouTube theme)
  if (intensity > 0.6) return "bg-red-500 text-white"; // Medium-high activity
  if (intensity > 0.4) return "bg-red-400 text-white"; // Medium activity
  if (intensity > 0.2) return "bg-red-300 text-gray-800"; // Medium-low activity
  return "bg-red-200 text-gray-700"; // Low activity - light red
};

// Utility function to extract title from AI response
function extractTitleFromResponse(content: string): { title: string; cleanContent: string } {
  const titleMatch = content.match(/\*\*([^*]+)\*\*/g);
  if (titleMatch && titleMatch.length > 0) {
    const title = titleMatch[0].replace(/\*\*/g, '');
    const cleanContent = content.replace(/\*\*[^*]+\*\*\s*/, '').trim();
    return { title, cleanContent };
  }
  return { title: '', cleanContent: content };
}

// Component to handle Ask MyBot with transcriptions for inline display
function AskMyBotWithTranscriptions({ selectedTopic, onTitleExtracted, onContentExtracted, topicIndex }: { selectedTopic: any; onTitleExtracted?: (index: number, title: string) => void; onContentExtracted?: (index: number, content: string) => void; topicIndex?: number }) {
  const [transcriptionsQuery, setTranscriptionsQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchTranscriptionsAndBuildQuery = async () => {
      setIsLoading(true);

      // Get the main keyword
      const keywords = selectedTopic.top_keywords || selectedTopic.keywords;
      let mainKeyword = "";
      if (keywords && Array.isArray(keywords) && keywords.length > 0) {
        const keywordList = keywords.map((k: any) =>
          typeof k === "string" ? k : k.word || k,
        );
        mainKeyword = keywordList[0];
      } else {
        mainKeyword = `Topic ${selectedTopic.topic_id || "N/A"}`;
      }

      // Simple prompt exactly as requested
      let query = `show me trends in 1024 characters. format it on news style with a title`;

      // Fetch actual transcriptions for related videos and append all of them
      const relatedVideos = selectedTopic.related_videos;
      if (
        relatedVideos &&
        Array.isArray(relatedVideos) &&
        relatedVideos.length > 0
      ) {
        // CRITICAL: Limit videos to prevent token overflow (1.4M tokens -> 1M limit)
        const limitedVideos = relatedVideos.slice(0, 2); // Only process 2 videos max
        const transcriptionPromises = limitedVideos.map(
          async (video: any, index: number) => {
            try {
              const response = await fetch(
                `/api/youtube-transcriptions/${encodeURIComponent(video.video_id)}`,
              );
              if (response.ok) {
                const transcriptionData = await response.json();
                return {
                  index: index + 1,
                  title: video.title || "Untitled",
                  transcription: (
                    transcriptionData.transcription ||
                    transcriptionData.summary ||
                    "No transcription available"
                  ).substring(0, 500), // Limit to 500 chars max
                };
              }
            } catch (error) {
              console.error(
                `Failed to fetch transcription for video ${video.video_id}:`,
                error,
              );
            }
            return null;
          },
        );

        const transcriptions = await Promise.all(transcriptionPromises);
        const validTranscriptions = transcriptions.filter((t) => t !== null);

        if (validTranscriptions.length > 0) {
          // Add LIMITED video transcriptions to prevent token overflow
          query += `\n\nVideo Excerpts (showing ${validTranscriptions.length} of ${relatedVideos.length} videos):\n`;
          validTranscriptions.forEach((trans: any) => {
            query += `\nVideo ${trans.index} - ${trans.title}:\n${trans.transcription}${trans.transcription.length >= 500 ? "..." : ""}\n`;
          });
        }
      }

      setTranscriptionsQuery(query);
      setIsLoading(false);
    };

    fetchTranscriptionsAndBuildQuery();
  }, [selectedTopic]);

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center py-8">
        <div className="flex items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span>Fetching video transcriptions...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-0">
      <AskMyBotModal
        isOpen={true}
        onClose={() => {}}
        embedded={true}
        autoSend={true}
        simplified={true}
        initialMessage={transcriptionsQuery}
        onTitleExtracted={onTitleExtracted && topicIndex !== undefined ? (title: string) => onTitleExtracted(topicIndex, title) : undefined}
        onContentExtracted={onContentExtracted && topicIndex !== undefined ? (content: string) => onContentExtracted(topicIndex, content) : undefined}
      />
    </div>
  );
}

export function YouTubeWeightedTopics({
  topics,
  onTopicClick,
  loading,
  handleViewTranscription,
  selectedWeek,
}: YouTubeWeightedTopicsProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTab, setActiveTab] = useState<{
    [key: number]: "trends" | "videos";
  }>({});
  const [extractedTitles, setExtractedTitles] = useState<{[key: number]: string}>({});
  const [extractedContent, setExtractedContent] = useState<{[key: number]: string}>({});
  const { toast } = useToast();
  const itemsPerPage = 5;
  const totalPages = Math.ceil((topics?.length || 40) / itemsPerPage);

  const [isSaving, setIsSaving] = useState(false);

  // Initialize all topics to show "trends" tab by default
  useEffect(() => {
    const initialTabs: { [key: number]: "trends" | "videos" } = {};
    topics?.forEach((_, index) => {
      initialTabs[index] = "trends";
    });
    setActiveTab(initialTabs);
  }, [topics]);

  const setTabForTopic = (topicIndex: number, tab: "trends" | "videos") => {
    setActiveTab((prev) => ({
      ...prev,
      [topicIndex]: tab,
    }));
  };

  const handleTitleExtracted = (topicIndex: number, title: string) => {
    setExtractedTitles(prev => ({
      ...prev,
      [topicIndex]: title
    }));
  };

  const handleContentExtracted = (topicIndex: number, content: string) => {
    setExtractedContent(prev => ({
      ...prev,
      [topicIndex]: content
    }));
  };

  const handleSaveAllTrends = async () => {
    if (!topics || topics.length === 0) {
      toast({
        title: "No Data",
        description: "No trending topics available to save.",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);

    try {
      // Get only the currently visible topics (same as displayed on page)
      const visibleTopics = topics.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

      // Get week and year from selectedWeek or fallback to current
      let week: number;
      let year: number;
      
      if (selectedWeek) {
        [year, week] = selectedWeek.split('-').map(Number);
      } else {
        // Fallback to current week calculation
        const now = new Date();
        year = now.getFullYear();
        week = Math.ceil((now.getTime() - new Date(year, 0, 1).getTime()) / (7 * 24 * 60 * 60 * 1000));
      }

      // Save each topic as a separate record
      const savePromises = visibleTopics.map(async (topic, pageIndex) => {
        const globalIndex = (currentPage - 1) * itemsPerPage + pageIndex;
        
        // Get keywords for this specific topic
        const keywords = topic.top_keywords && Array.isArray(topic.top_keywords)
          ? topic.top_keywords
          : topic.keywords && Array.isArray(topic.keywords)
            ? topic.keywords.map((k: any) => typeof k === "string" ? k : k.word || k)
            : [];

        // Get title and content for this specific topic
        const title = extractedTitles[globalIndex];
        const content = extractedContent[globalIndex];

        // Get source links for this specific topic
        const sourceLinks = topic.related_videos?.map((video: any) => ({
          video_id: video.video_id,
          title: video.title,
          url: video.url || `https://www.youtube.com/watch?v=${video.video_id}`
        })) || [];

        // Create individual news record
        const newsData = {
          social_media_name: "YouTube",
          week_year: `${week}-${year}`,
          keywords: keywords,
          article: content || `Trending topic analysis: ${keywords.slice(0, 5).join(', ')}`,
          header: title || `YouTube Trending Topic #${globalIndex + 1} - Week ${week} ${year}`,
          sourcelist: sourceLinks
        };

        return apiRequest("POST", "/api/news", newsData);
      });

      await Promise.all(savePromises);
      toast({
        title: "Success",
        description: `Successfully saved ${visibleTopics.length} trending topics as separate records!`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: `Failed to save trends: ${error.message}`,
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 20 }).map((_, i) => (
          <div key={i} className="h-16 bg-gray-200 rounded animate-pulse"></div>
        ))}
      </div>
    );
  }

  if (!topics || topics.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p>No trending topics available</p>
      </div>
    );
  }

  // Calculate max video count for normalization
  const videoCounts = topics.map((topic) => topic.related_videos?.length || 0);
  const maxVideos = Math.max(...videoCounts);

  return (
    <div className="space-y-4">
      {/* Top Controls - Pagination + Ask MyBot */}
      <div className="flex items-center justify-between mb-4">
        <div className="text-sm text-gray-600">
          Showing {(currentPage - 1) * itemsPerPage + 1}-
          {Math.min(currentPage * itemsPerPage, topics.length)} of{" "}
          {topics.length} topics
        </div>
        <div className="flex items-center gap-4">
          {/* Ask MyBot Button - Top Right */}
          <Button
            variant="outline"
            onClick={() => {
              const allKeywords = topics
                .slice(0, 10)
                .map((topic) => {
                  const keywords =
                    topic.top_keywords && Array.isArray(topic.top_keywords)
                      ? topic.top_keywords
                      : topic.keywords && Array.isArray(topic.keywords)
                        ? topic.keywords.map((k: any) =>
                            typeof k === "string" ? k : k.word || k,
                          )
                        : [];
                  return keywords[0];
                })
                .filter(Boolean)
                .join(", ");
              if (allKeywords) {
                window.location.href = `/ask?q=${encodeURIComponent(`YouTube trending topics: ${allKeywords}`)}`;
              }
            }}
            className="px-4 py-2 border-red-600 text-red-600 hover:bg-red-50"
          >
            <Bot className="w-4 h-4 mr-2" />
            Ask MyBot about All Topics
          </Button>

          {/* Save All Trends Button */}
          <Button
            variant="outline"
            onClick={handleSaveAllTrends}
            disabled={isSaving}
            className="px-4 py-2 border-green-600 text-green-600 hover:bg-green-50 disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                Save All Trends
              </>
            )}
          </Button>

          {/* Pagination */}
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="bg-red-600 hover:bg-red-700 text-white disabled:bg-gray-300 disabled:text-gray-500"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </Button>
            <span className="text-sm font-medium px-3">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="bg-red-600 hover:bg-red-700 text-white disabled:bg-gray-300 disabled:text-gray-500"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Expanded Topic Cards with Tabs */}
      <div className="space-y-6">
        {topics
          .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
          .map((topic, pageIndex) => {
            const index = (currentPage - 1) * itemsPerPage + pageIndex;
            const colorClass = getColorFromTopic(topic, maxVideos);
            const videoCount = topic.related_videos?.length || 0;
            const currentTab = activeTab[index] || "trends";

            // Get keywords from either format
            const keywords =
              topic.top_keywords && Array.isArray(topic.top_keywords)
                ? topic.top_keywords
                : topic.keywords && Array.isArray(topic.keywords)
                  ? topic.keywords.map((k: any) =>
                      typeof k === "string" ? k : k.word || k,
                    )
                  : [];

            return (
              <div key={index} className="border rounded-lg bg-white shadow-sm">
                {/* Topic Header */}
                <div className={`${colorClass} rounded-t-lg p-4`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <span className="text-xl font-bold">
                        #{topic.topic_id || index + 1}
                      </span>
                      <div>
                        <div className="font-medium">
                          {extractedTitles[index] ? (
                            <div className="font-bold text-lg mb-1">
                              {extractedTitles[index]}
                            </div>
                          ) : null}
                          {keywords.length > 0 ? (
                            <div className="flex flex-wrap gap-1 text-sm opacity-80">
                              {keywords.slice(0, 5).map((keyword, i) => (
                                <span
                                  key={i}
                                  className={
                                    i === 0 ? "font-medium" : "font-normal"
                                  }
                                >
                                  {keyword}
                                  {i < Math.min(keywords.length - 1, 4)
                                    ? ","
                                    : ""}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <div className="opacity-70 text-sm">No keywords</div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      {/* Ask MyBot for this specific topic */}
                      <Button
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          const mainKeyword =
                            keywords[0] ||
                            `Topic ${topic.topic_id || index + 1}`;
                          window.location.href = `/ask?q=${encodeURIComponent(mainKeyword)}`;
                        }}
                        className="bg-red-700 hover:bg-red-800 text-white text-xs px-3 py-1"
                      >
                        <Bot className="w-3 h-3 mr-1" />
                        Ask MyBot
                      </Button>

                      {videoCount > 0 && (
                        <div className="flex items-center gap-2">
                          <Video className="w-4 h-4" />
                          <span className="font-bold">{videoCount}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Tab Navigation */}
                <div className="border-b bg-white">
                  <div className="flex">
                    <button
                      className={`px-6 py-3 font-medium transition-colors ${
                        currentTab === "trends"
                          ? "border-b-2 border-red-600 text-red-600 bg-red-50"
                          : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                      }`}
                      onClick={() => setTabForTopic(index, "trends")}
                    >
                      <Bot className="h-4 w-4 inline-block mr-2" />
                      Trends
                    </button>
                    <button
                      className={`px-6 py-3 font-medium transition-colors ${
                        currentTab === "videos"
                          ? "border-b-2 border-red-600 text-red-600 bg-red-50"
                          : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                      }`}
                      onClick={() => setTabForTopic(index, "videos")}
                    >
                      <Video className="h-4 w-4 inline-block mr-2" />
                      See Sources ({videoCount})
                    </button>
                  </div>
                </div>

                {/* Tab Content */}
                <div className="bg-white">
                  {/* Trends Tab - AI Analysis */}
                  {currentTab === "trends" && (
                    <div className="p-4 min-h-0">
                      <AskMyBotWithTranscriptions 
                        selectedTopic={topic} 
                        onTitleExtracted={handleTitleExtracted}
                        onContentExtracted={handleContentExtracted}
                        topicIndex={index}
                      />
                    </div>
                  )}

                  {/* See Sources Tab - Collapsed by default */}
                  {currentTab === "videos" && (
                    <div className="p-4">
                      {topic.related_videos &&
                      Array.isArray(topic.related_videos) &&
                      topic.related_videos.length > 0 ? (
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 gap-4">
                            {topic.related_videos.map(
                              (video: any, videoIndex: number) => {
                                const videoId = video.video_id;
                                const thumbnailUrl = videoId
                                  ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`
                                  : "";

                                return (
                                  <div
                                    key={videoIndex}
                                    className="border rounded-lg p-4 bg-gray-50 hover:bg-gray-100 transition-colors"
                                  >
                                    <div className="flex items-start gap-4">
                                      {/* Thumbnail */}
                                      <div className="flex-shrink-0">
                                        {thumbnailUrl ? (
                                          <img
                                            src={thumbnailUrl}
                                            alt="YouTube Video Thumbnail"
                                            className="w-32 h-24 object-cover rounded"
                                            onError={(e) => {
                                              e.currentTarget.style.display =
                                                "none";
                                            }}
                                          />
                                        ) : (
                                          <div className="w-32 h-24 bg-gray-200 rounded flex items-center justify-center">
                                            <Video className="h-8 w-8 text-gray-400" />
                                          </div>
                                        )}
                                      </div>

                                      {/* Content */}
                                      <div className="flex-1 min-w-0">
                                        <h5 className="font-medium text-gray-900 mb-2">
                                          {video.title ||
                                            `Video ${video.video_id}`}
                                        </h5>

                                        {/* Summary */}
                                        {video.summary ? (
                                          <div className="text-sm text-gray-700 mb-3 whitespace-pre-wrap">
                                            {video.summary.length > 200
                                              ? video.summary.substring(
                                                  0,
                                                  200,
                                                ) + "..."
                                              : video.summary}
                                          </div>
                                        ) : (
                                          <div className="text-sm text-gray-500 mb-3 italic">
                                            No summary available
                                          </div>
                                        )}

                                        {/* Video Details */}
                                        {video.probability && (
                                          <p className="text-xs text-gray-500 mb-3">
                                            Relevance:{" "}
                                            {(video.probability * 100).toFixed(
                                              1,
                                            )}
                                            %
                                          </p>
                                        )}

                                        {/* Action Buttons */}
                                        <div className="flex gap-3 flex-wrap">
                                          {video.url && (
                                            <a
                                              href={video.url}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="inline-flex items-center gap-1 text-sm bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded"
                                            >
                                              <ExternalLink className="h-3 w-3" />
                                              Watch on YouTube
                                            </a>
                                          )}
                                          <button
                                            onClick={async (e) => {
                                              e.stopPropagation();
                                              try {
                                                const response = await fetch(
                                                  `/api/youtube-transcriptions/${encodeURIComponent(video.video_id)}`,
                                                );
                                                if (response.ok) {
                                                  const transcriptionData =
                                                    await response.json();
                                                  handleViewTranscription(
                                                    transcriptionData,
                                                  );
                                                } else {
                                                  toast({
                                                    title:
                                                      "Transcription Not Available",
                                                    description: `No transcription found for video ${video.video_id}`,
                                                    variant: "destructive",
                                                  });
                                                }
                                              } catch (error) {
                                                toast({
                                                  title: "Error",
                                                  description:
                                                    "Failed to load transcription",
                                                  variant: "destructive",
                                                });
                                              }
                                            }}
                                            className="inline-flex items-center gap-1 text-sm bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded"
                                          >
                                            <FileText className="h-3 w-3" />
                                            Read Transcription
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              },
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-6 text-gray-500">
                          <Video className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                          <p className="text-sm">
                            No related videos found for this topic
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
      </div>

      {/* Bottom Pagination Controls - Duplicate */}
      <div className="flex items-center justify-center mt-6">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="bg-red-600 hover:bg-red-700 text-white disabled:bg-gray-300 disabled:text-gray-500"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>
          <span className="text-sm font-medium px-3">
            Page {currentPage} of {totalPages}
          </span>
          <Button
            size="sm"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="bg-red-600 hover:bg-red-700 text-white disabled:bg-gray-300 disabled:text-gray-500"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
