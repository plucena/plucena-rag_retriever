import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Video, ExternalLink, Bot } from "lucide-react";
import { AskMyBotModal } from "@/components/ask-mybot-modal";

interface TikTokVideo {
  video_id: string;
  title: string;
  url?: string;
  probability: number;
  confidence?: number;
  summary?: string;
}

interface TikTokTopic {
  topic_id: number;
  top_keywords: string[];
  related_videos: TikTokVideo[];
}

interface TikTokTopicModalProps {
  topic: TikTokTopic | null;
  isOpen: boolean;
  onClose: () => void;
  topicIndex?: number;
}

interface VideoData {
  videourl: string;
  title?: string;
  description?: string;
  transcription?: string;
}

// Component to handle Ask MyBot with TikTok videos
function AskMyBotWithTikTok({ selectedTopic }: { selectedTopic: any }) {
  const [tikTokQuery, setTikTokQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchTikTokAndBuildQuery = async () => {
      setIsLoading(true);
      
      // Get the main keywords
      const keywords = selectedTopic.top_keywords || selectedTopic.keywords;
      let mainKeywords = '';
      if (keywords && Array.isArray(keywords) && keywords.length > 0) {
        const keywordList = keywords.map((k: any) => typeof k === 'string' ? k : (k.word || k)).slice(0, 5);
        mainKeywords = keywordList.join(', ');
      } else {
        mainKeywords = `Topic ${selectedTopic.topic_id || 'N/A'}`;
      }
      
      // Use the related videos provided by the API for trend analysis
      let query = `Analyze TikTok trends for keywords: ${mainKeywords}`;

      // Use the related videos data that the API already provides
      const relatedVideos = selectedTopic.related_videos;
      if (relatedVideos && Array.isArray(relatedVideos) && relatedVideos.length > 0) {
        query += `\n\nBased on ${relatedVideos.length} TikTok videos related to this trend:\n`;
        
        // Limit videos to prevent token overflow
        const limitedVideos = relatedVideos.slice(0, 4);
        limitedVideos.forEach((video: any, index: number) => {
          query += `\nVideo ${index + 1}: ${video.title || 'Untitled'}\n`;
          query += `Confidence: ${(video.confidence * 100).toFixed(1)}%\n`;
          if (video.url) {
            query += `URL: ${video.url}\n`;
          }
          query += '\n';
        });
        
        query += `\nAnalyze what trends and patterns you can identify from these ${relatedVideos.length} TikTok videos related to: ${mainKeywords}`;
      } else {
        query += `\n\nNo related videos found for this trend. Provide general analysis of these trending keywords: ${mainKeywords}`;
      }

      setTikTokQuery(query);
      setIsLoading(false);
    };

    fetchTikTokAndBuildQuery();
  }, [selectedTopic]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-gray-600">Analyzing TikTok videos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full">
      <AskMyBotModal
        isOpen={true}
        onClose={() => {}}
        embedded={true}
        autoSend={true}
        simplified={true}
        initialMessage={tikTokQuery}
      />
    </div>
  );
}

export function TikTokTopicModal({ topic, isOpen, onClose, topicIndex }: TikTokTopicModalProps) {
  const [activeTab, setActiveTab] = useState<'askbot' | 'videos'>('askbot');
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [videoDetails, setVideoDetails] = useState(new Map<string, VideoData>());

  const sortedVideos = topic?.related_videos?.sort((a, b) => b.probability - a.probability) || [];
  const keywords = topic?.top_keywords || [];

  const getTopicTitle = () => {
    if (keywords.length > 0) {
      return keywords.join(', ');
    }
    return `Topic ${topicIndex !== undefined ? topicIndex + 1 : topic?.topic_id || 'N/A'}`;
  };

  // Function to check if transcription contains any trending keywords
  const transcriptionContainsKeywords = (transcription: string): boolean => {
    if (!transcription || keywords.length === 0) {
      return false;
    }
    
    return keywords.some(keyword => 
      transcription.toLowerCase().includes(keyword.toLowerCase())
    );
  };
  
  // Filter videos that have transcriptions containing keywords
  const filteredVideos = sortedVideos.filter((video) => {
    const videoData = videoDetails.get(video.video_id);
    return videoData?.transcription && transcriptionContainsKeywords(videoData.transcription);
  });

  // Function to highlight trending topic keywords in text
  const highlightKeywords = (text: string): JSX.Element => {
    if (!text || keywords.length === 0) {
      return <span>{text}</span>;
    }

    // Create a pattern that matches any of the keywords (case-insensitive)
    const keywordPattern = keywords
      .map(keyword => keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) // Escape special regex characters
      .join('|');
    
    const regex = new RegExp(`(${keywordPattern})`, 'gi');
    const parts = text.split(regex);

    return (
      <span>
        {parts.map((part, index) => {
          const isKeyword = keywords.some(keyword => 
            part.toLowerCase() === keyword.toLowerCase()
          );
          
          return isKeyword ? (
            <span 
              key={index} 
              className="bg-yellow-200 dark:bg-yellow-800 px-1 rounded font-medium"
            >
              {part}
            </span>
          ) : (
            <span key={index}>{part}</span>
          );
        })}
      </span>
    );
  };

  // Display the API-provided related videos directly
  useEffect(() => {
    if (!isOpen || !topic || !topic.related_videos?.length) {
      setLoadingVideos(false);
      return;
    }

    const processApiVideos = () => {
      setLoadingVideos(true);
      
      // Create video details map from API-provided videos
      const detailsMap = new Map();
      topic.related_videos.forEach((video: any) => {
        detailsMap.set(video.video_id, {
          videourl: video.url || video.video_id,
          title: video.title,
          description: '', // API doesn't provide description
          transcription: '' // API doesn't provide transcription
        });
      });
      setVideoDetails(detailsMap);
      setLoadingVideos(false);
    };

    processApiVideos();
  }, [isOpen, topic]);

  if (!isOpen || !topic) return null;

  return (
    <div className={`fixed inset-0 z-50 ${isOpen ? 'block' : 'hidden'}`}>
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-4xl -translate-x-1/2 -translate-y-1/2 bg-white rounded-lg shadow-lg max-h-[80vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b">
          <h3 className="text-lg font-semibold">
            Topic: {getTopicTitle()}
          </h3>
          <div className="flex items-center gap-3">
            <Button 
              onClick={() => {
                // Get the main keywords
                const mainKeywords = keywords.slice(0, 5);
                
                if (mainKeywords.length > 0) {
                  const query = mainKeywords.join(', ');
                  
                  // Close the modal
                  onClose();
                  
                  // Navigate to Ask page with keywords as URL parameter
                  window.location.href = `/ask?q=${encodeURIComponent(query)}`;
                }
              }}
              size="sm"
              className="flex items-center gap-2 bg-pink-600 hover:bg-pink-700 text-white"
            >
              <Bot className="h-4 w-4" />
              Ask MyBot
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onClose();
                setActiveTab('askbot'); // Reset to trends tab when closing
              }}
              className="h-6 w-6 p-0"
            >
              ✕
            </Button>
          </div>
        </div>
        
        {/* Tab Navigation */}
        <div className="border-b">
          <div className="flex">
            <button
              className={`px-6 py-3 font-medium transition-colors ${
                activeTab === 'askbot'
                  ? 'border-b-2 border-blue-600 text-blue-600 bg-blue-50'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
              onClick={() => setActiveTab('askbot')}
            >
              <Bot className="h-4 w-4 inline-block mr-2" />
              Trends
            </button>
            <button
              className={`px-6 py-3 font-medium transition-colors ${
                activeTab === 'videos'
                  ? 'border-b-2 border-blue-600 text-blue-600 bg-blue-50'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
              onClick={() => setActiveTab('videos')}
            >
              <Video className="h-4 w-4 inline-block mr-2" />
              Related Videos ({topic.related_videos?.length || 0})
            </button>
          </div>
        </div>
        
        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {/* Related Videos Tab */}
          {activeTab === 'videos' && (
            <div className="p-6 h-full overflow-y-auto">
              {/* Keywords display */}
              {keywords.length > 0 && (
                <div className="space-y-2 mb-6">
                  <h4 className="text-sm font-medium text-gray-700">Related Keywords:</h4>
                  <div className="flex flex-wrap gap-1">
                    {keywords.map((keyword, idx) => (
                      <Badge key={idx} variant="outline" className="text-xs">
                        {keyword}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Videos list */}
              <div className="space-y-3">
            {loadingVideos ? (
              <div className="flex items-center justify-center py-8">
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm text-muted-foreground">Loading TikTok videos...</span>
                </div>
              </div>
            ) : sortedVideos.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-muted-foreground">No related videos found for this topic</p>
              </div>
            ) : (
              // Display API-provided videos directly
              sortedVideos.map((video, idx) => {
                const videoData = videoDetails.get(video.video_id);
                
                return (
                  <div
                    key={video.video_id}
                    className="border rounded-lg p-4 hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-sm font-medium">
                            {video.title || `Video ${video.video_id}`}
                          </span>
                          <Badge variant="secondary" className="text-xs">
                            {video.confidence ? `${(video.confidence * 100).toFixed(1)}% confidence` : 
                             video.probability ? `${(video.probability * 100).toFixed(1)}% match` : 'Related'}
                          </Badge>
                        </div>
                        
                        <div className="space-y-3">
                          {/* Video Description from Database */}
                          {videoData?.description ? (
                            <div className="space-y-2">
                              <h5 className="text-xs font-medium text-gray-500 uppercase tracking-wide">Description</h5>
                              <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                                {highlightKeywords(videoData.description.length > 200 
                                  ? videoData.description.substring(0, 200) + '...' 
                                  : videoData.description)}
                              </div>
                            </div>
                          ) : video.summary ? (
                            <div className="space-y-2">
                              <h5 className="text-xs font-medium text-gray-500 uppercase tracking-wide">Summary</h5>
                              <div className="text-sm text-gray-700 line-clamp-4">
                                {highlightKeywords(video.summary)}
                              </div>
                            </div>
                          ) : video.title ? (
                            <div className="space-y-2">
                              <h5 className="text-xs font-medium text-gray-500 uppercase tracking-wide">Title</h5>
                              <div className="text-sm text-gray-700 line-clamp-3">
                                {highlightKeywords(video.title)}
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <p className="text-sm text-gray-700">
                                TikTok video from trending analysis
                              </p>
                              <p className="text-xs text-gray-500">
                                Related to: {keywords.join(', ')}
                              </p>
                            </div>
                          )}

                          {/* Full Transcription */}
                          {videoData?.transcription && (
                            <div className="space-y-2">
                              <h5 className="text-xs font-medium text-gray-500 uppercase tracking-wide">Full Transcription</h5>
                              <div className="max-h-40 overflow-y-auto bg-gray-50 p-3 rounded border">
                                <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                                  {highlightKeywords(videoData.transcription)}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                        className="shrink-0"
                      >
                        <a
                          href={videoData?.videourl || video.url || `#tiktok-${video.video_id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1"
                        >
                          <ExternalLink className="h-3 w-3" />
                          View Video
                        </a>
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
              </div>
            </div>
          )}
          
          {/* Ask MyBot/Trends Tab */}
          {activeTab === 'askbot' && (
            <div className="h-full">
              <AskMyBotWithTikTok selectedTopic={topic} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}