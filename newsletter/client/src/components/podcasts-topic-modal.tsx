import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, Hash, Loader2, Headphones, Bot } from "lucide-react";

interface Episode {
  probability: number;
  title: string;
  url: string;
  video_id: string;
}

interface EpisodeData {
  episode_guid: string;
  feed_title: string;
  feed_description: string;
  feed_link: string;
  feed_author: string;
  feed_summary: string;
  episode_title: string;
  episode_description: string;
  episode_link: string;
  episode_summary: string;
}

interface Topic {
  topic_id: number;
  top_keywords: string[];
  related_videos: Episode[];
}

interface PodcastsTopicModalProps {
  isOpen: boolean;
  onClose: () => void;
  topic: Topic | null;
  topicIndex?: number;
}

export function PodcastsTopicModal({ isOpen, onClose, topic, topicIndex }: PodcastsTopicModalProps) {
  const [selectedKeyword, setSelectedKeyword] = useState<string | null>(null);
  const [episodeDetails, setEpisodeDetails] = useState<Map<string, EpisodeData>>(new Map());
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);

  const keywords = topic?.top_keywords || [];

  // Get the keywords for the title
  const getTopicTitle = () => {
    if (!topic) return "Topic";
    
    if (keywords.length > 0) {
      return keywords.slice(0, 5).join(', ');
    }
    return `Topic ${topicIndex !== undefined ? topicIndex + 1 : topic.topic_id || 'N/A'}`;
  };

  // Function to check if episode content contains any trending keywords
  const episodeContainsKeywords = (episode: Episode, episodeData?: EpisodeData): boolean => {
    if (keywords.length === 0) {
      return true; // Show all if no keywords
    }
    
    // Check in episode summary, description, and title
    const searchableText = [
      episodeData?.episode_summary || '',
      episodeData?.episode_description || '',
      episodeData?.episode_title || episode.title || ''
    ].join(' ').toLowerCase();
    
    return keywords.some(keyword => 
      searchableText.includes(keyword.toLowerCase())
    );
  };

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

  // Fetch episode summaries from database using podcast_guid from trending API
  useEffect(() => {
    if (!isOpen || !topic || !topic.related_videos?.length) return;

    const fetchEpisodeSummaries = async () => {
      setLoadingEpisodes(true);
      setEpisodeDetails(new Map());
      
      // For each episode from trending API, use the podcast_guid to get episode summary
      for (const episode of topic.related_videos) {
        try {
          // Use the podcast_guid (now correctly returned by API) to fetch episode details
          const response = await fetch(`/api/podcasts/${encodeURIComponent(episode.video_id)}`);

          if (response.ok) {
            const episodeData = await response.json();
            setEpisodeDetails(prev => new Map(prev).set(episode.video_id, episodeData));
          }
        } catch (error) {
          console.error(`Failed to fetch summary for episode ${episode.video_id}:`, error);
        }
      }
      
      setLoadingEpisodes(false);
    };

    fetchEpisodeSummaries();
  }, [isOpen, topic]);

  if (!topic) return null;

  // Filter episodes by keyword selection or by content containing trending keywords
  const filteredEpisodes = selectedKeyword 
    ? topic.related_videos.filter(episode => 
        episode.title.toLowerCase().includes(selectedKeyword.toLowerCase())
      )
    : topic.related_videos.filter(episode => {
        const episodeData = episodeDetails.get(episode.video_id);
        return episodeContainsKeywords(episode, episodeData);
      });

  const sortedEpisodes = [...filteredEpisodes].sort((a, b) => b.probability - a.probability);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Headphones className="h-4 w-4" />
            {getTopicTitle()}
          </DialogTitle>
          <DialogDescription>
            {loadingEpisodes 
              ? `Loading ${topic?.related_videos?.length || 0} podcast episodes...`
              : `${filteredEpisodes.length} podcast episodes with relevant content (${topic?.related_videos?.length || 0} total)`
            }
          </DialogDescription>
        </DialogHeader>
        
        <div className="flex-1 overflow-y-auto space-y-4">
          {/* Keywords */}
          {keywords.length > 0 && (
            <div>
              <h4 className="text-sm font-medium mb-2">Keywords</h4>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={selectedKeyword === null ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedKeyword(null)}
                  className="text-xs"
                >
                  All ({topic.related_videos.length})
                </Button>
                {keywords.map((keyword, idx) => (
                  <Button
                    key={idx}
                    variant={selectedKeyword === keyword ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedKeyword(keyword)}
                    className="text-xs"
                  >
                    {keyword}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Ask MyBot Button */}
          <div className="flex justify-center">
            <Button 
              onClick={() => {
                // Get the highest frequency keyword (first one)
                const keywords = topic.top_keywords || [];
                let searchQuery = '';
                if (keywords.length > 0) {
                  searchQuery = keywords[0]; // Take only the highest frequency keyword
                } else {
                  searchQuery = `Topic ${topicIndex !== undefined ? topicIndex + 1 : topic.topic_id || 'N/A'}`;
                }
                
                // Close the modal
                onClose();
                
                // Navigate to Ask page with keyword as URL parameter
                window.location.href = `/ask?q=${encodeURIComponent(searchQuery)}`;
              }}
              className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white"
            >
              <Bot className="h-4 w-4" />
              Ask MyBot about this topic
            </Button>
          </div>

          {/* Episodes */}
          <div>
            <h4 className="text-sm font-medium mb-3">
              Related Episodes {selectedKeyword && `for "${selectedKeyword}"`}
            </h4>
            
            {sortedEpisodes.length === 0 ? (
              <div className="text-center py-8">
                {selectedKeyword ? (
                  <p className="text-sm text-muted-foreground">
                    No episodes found for the selected keyword.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">
                      No episodes found with content containing the trending keywords:
                    </p>
                    <div className="flex flex-wrap gap-1 justify-center">
                      {keywords.map((keyword, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs">
                          {keyword}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      {topic?.related_videos?.length || 0} episodes available but none match the keywords in their content
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 max-h-[70vh] overflow-y-auto">
                {loadingEpisodes ? (
                  <div className="space-y-3">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="border rounded-lg p-4">
                        <div className="animate-pulse">
                          <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                          <div className="h-3 bg-gray-200 rounded w-1/2 mb-2"></div>
                          <div className="h-12 bg-gray-200 rounded"></div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  // Display episodes from trending API with database details
                  sortedEpisodes.map((episode, idx) => {
                    const episodeData = episodeDetails.get(episode.video_id);
                    
                    return (
                      <div
                        key={episode.video_id}
                        className="border rounded-lg p-4 hover:bg-accent/50 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="text-sm font-medium">
                                {highlightKeywords(episodeData?.episode_title || episode.title || `Episode ${episode.video_id}`)}
                              </span>
                              <Badge variant="secondary" className="text-xs">
                                {(episode.probability * 100).toFixed(1)}% match
                              </Badge>
                            </div>
                            
                            {episodeData?.feed_author && (
                              <p className="text-xs text-muted-foreground mb-2">
                                by {episodeData.feed_author}
                              </p>
                            )}
                            
                            <div className="space-y-2">
                              {episodeData?.episode_summary && episodeData.episode_summary.trim() !== '' ? (
                                <div className="text-sm text-gray-700">
                                  <div className="font-medium text-xs text-gray-500 mb-1">Episode Summary:</div>
                                  <div className="whitespace-pre-wrap break-words">
                                    {highlightKeywords(episodeData.episode_summary)}
                                  </div>
                                </div>
                              ) : episodeData?.episode_description && episodeData.episode_description.trim() !== '' ? (
                                <div className="text-sm text-gray-700">
                                  <div className="font-medium text-xs text-gray-500 mb-1">Episode Description:</div>
                                  <div className="whitespace-pre-wrap break-words">
                                    {highlightKeywords(episodeData.episode_description)}
                                  </div>
                                </div>
                              ) : episode.title ? (
                                <div className="text-sm text-gray-700">
                                  <div className="font-medium text-xs text-gray-500 mb-1">Episode Title:</div>
                                  <div className="whitespace-pre-wrap break-words">
                                    {highlightKeywords(episode.title)}
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-1">
                                  <p className="text-sm text-gray-700">
                                    Episode from trending analysis
                                  </p>
                                  <p className="text-xs text-gray-500">
                                    Related to: {keywords.join(', ')}
                                  </p>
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
                              href={episodeData?.episode_link || episode.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1"
                            >
                              <Headphones className="h-3 w-3" />
                              Listen
                            </a>
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}