import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, Hash, Loader2, Bot, MessageSquare } from "lucide-react";
import { AskMyBotModal } from "@/components/ask-mybot-modal";

interface Tweet {
  probability: number;
  title: string;
  url: string;
  video_id: string;
}

interface TweetData {
  id: string;
  tweet_id: string;
  author_name: string;
  author_username: string;
  full_text: string;
  created_at: string;
  retweet_count: number;
  like_count: number;
  reply_count: number;
}

interface Topic {
  topic_id: number;
  keywords: Array<{ weight: number; word: string }>;
  related_videos: Tweet[];
}

// Component to handle Ask MyBot with tweets
function AskMyBotWithTweets({ selectedTopic }: { selectedTopic: any }) {
  const [tweetsQuery, setTweetsQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchTweetsAndBuildQuery = async () => {
      setIsLoading(true);
      
      // Get the main keywords
      const keywords = selectedTopic.keywords || selectedTopic.top_keywords;
      let mainKeywords = '';
      if (keywords && Array.isArray(keywords) && keywords.length > 0) {
        const keywordList = keywords.map((k: any) => typeof k === 'string' ? k : (k.word || k)).slice(0, 5);
        mainKeywords = keywordList.join(', ');
      } else {
        mainKeywords = `Topic ${selectedTopic.topic_id || 'N/A'}`;
      }
      
      // Simple prompt for tweets analysis
      let query = `show me trends in 1024 characters`;

      // Fetch actual tweets for related videos and append them
      const relatedTweets = selectedTopic.related_videos;
      if (relatedTweets && Array.isArray(relatedTweets) && relatedTweets.length > 0) {
        // Limit tweets to prevent token overflow
        const limitedTweets = relatedTweets.slice(0, 3); // Only process 3 tweets max
        const tweetPromises = limitedTweets.map(async (tweet: any, index: number) => {
          try {
            const response = await fetch(`/api/tweets/${encodeURIComponent(tweet.video_id)}`);
            if (response.ok) {
              const tweetData = await response.json();
              return {
                index: index + 1,
                author: tweetData.author_name || 'Unknown',
                username: tweetData.author_username || '',
                text: (tweetData.full_text || 'No tweet content available').substring(0, 300) // Limit to 300 chars max
              };
            }
          } catch (error) {
            console.error(`Failed to fetch tweet ${tweet.video_id}:`, error);
          }
          return null;
        });

        const tweets = await Promise.all(tweetPromises);
        const validTweets = tweets.filter(t => t !== null);

        if (validTweets.length > 0) {
          // Add LIMITED tweet content to prevent token overflow
          query += `\n\nTweet Excerpts (showing ${validTweets.length} of ${relatedTweets.length} tweets):\n`;
          validTweets.forEach((tweet: any) => {
            query += `\nTweet ${tweet.index} - ${tweet.author} (@${tweet.username}):\n${tweet.text}${tweet.text.length >= 300 ? '...' : ''}\n`;
          });
        }
      }

      setTweetsQuery(query);
      setIsLoading(false);
    };

    fetchTweetsAndBuildQuery();
  }, [selectedTopic]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-gray-600">Analyzing tweets...</p>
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
        initialMessage={tweetsQuery}
      />
    </div>
  );
}

interface TweetsTopicModalProps {
  isOpen: boolean;
  onClose: () => void;
  topic: Topic | null;
  topicIndex?: number;
}

export function TweetsTopicModal({ isOpen, onClose, topic, topicIndex }: TweetsTopicModalProps) {
  const [activeTab, setActiveTab] = useState<'askbot' | 'tweets'>('askbot');
  const [selectedKeyword, setSelectedKeyword] = useState<string | null>(null);
  const [tweetDetails, setTweetDetails] = useState<Map<string, TweetData>>(new Map());
  const [loadingTweets, setLoadingTweets] = useState<Set<string>>(new Set());

  // Extract keywords from topic for easier access
  const keywords = topic?.keywords?.map(k => k.word) || [];

  // Helper function to check if tweet contains any of the trending keywords
  const tweetContainsKeywords = (tweet: Tweet, tweetData?: TweetData) => {
    if (!tweetData || !tweetData.full_text) return false;
    
    const tweetText = tweetData.full_text.toLowerCase();
    return keywords.some(keyword => 
      tweetText.includes(keyword.toLowerCase())
    );
  };

  // Helper function to highlight keywords in text
  const highlightKeywords = (text: string) => {
    if (!text || keywords.length === 0) return text;
    
    let highlightedText = text;
    keywords.forEach(keyword => {
      const regex = new RegExp(`(${keyword})`, 'gi');
      highlightedText = highlightedText.replace(regex, '<mark>$1</mark>');
    });
    
    return <span dangerouslySetInnerHTML={{ __html: highlightedText }} />;
  };

  // Fetch tweet details when modal opens
  useEffect(() => {
    if (!isOpen || !topic?.related_videos) return;

    const fetchTweetDetails = async () => {
      const tweetsToFetch = topic.related_videos.slice(0, 50); // Limit to first 50 tweets
      
      for (const tweet of tweetsToFetch) {
        if (!tweetDetails.has(tweet.video_id)) {
          setLoadingTweets(prev => new Set(prev).add(tweet.video_id));
          
          try {
            const response = await fetch(`/api/tweets/${encodeURIComponent(tweet.video_id)}`);
            if (response.ok) {
              const tweetData = await response.json();
              setTweetDetails(prev => new Map(prev).set(tweet.video_id, tweetData));
            }
          } catch (error) {
            console.error(`Failed to fetch tweet ${tweet.video_id}:`, error);
          } finally {
            setLoadingTweets(prev => {
              const newSet = new Set(prev);
              newSet.delete(tweet.video_id);
              return newSet;
            });
          }
        }
      }
    };

    fetchTweetDetails();
  }, [isOpen, topic]);

  if (!topic) return null;

  // Filter tweets by selected keyword or by content containing trending keywords
  const filteredTweets = selectedKeyword 
    ? topic.related_videos.filter(tweet => 
        tweet.title.toLowerCase().includes(selectedKeyword.toLowerCase()) ||
        tweet.url.toLowerCase().includes(selectedKeyword.toLowerCase())
      )
    : topic.related_videos.filter(tweet => {
        const tweetData = tweetDetails.get(tweet.video_id);
        return tweetContainsKeywords(tweet, tweetData);
      });

  // Sort tweets by probability (highest first)
  const sortedTweets = [...filteredTweets].sort((a, b) => b.probability - a.probability);

  // Get topic title from keywords
  const getTopicTitle = () => {
    if (!topic) return "Topic";
    
    if (keywords.length > 0) {
      return keywords.slice(0, 5).join(', ');
    }
    return `Topic ${topicIndex !== undefined ? topicIndex + 1 : topic.keywords?.[0]?.word || 'N/A'}`;
  };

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
                // Get the highest frequency keyword (first one)
                const mainKeywords = topic.keywords
                  .sort((a, b) => b.weight - a.weight) // Sort by weight (highest first)
                  .slice(0, 5) // Take top 5 keywords
                  .map(k => k.word)
                  .filter(Boolean);
                
                if (mainKeywords.length > 0) {
                  const query = mainKeywords.join(', ');
                  
                  // Close the modal
                  onClose();
                  
                  // Navigate to Ask page with keywords as URL parameter
                  window.location.href = `/ask?q=${encodeURIComponent(query)}`;
                }
              }}
              size="sm"
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white"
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
                activeTab === 'tweets'
                  ? 'border-b-2 border-blue-600 text-blue-600 bg-blue-50'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
              onClick={() => setActiveTab('tweets')}
            >
              <MessageSquare className="h-4 w-4 inline-block mr-2" />
              Related Tweets ({topic.related_videos?.length || 0})
            </button>
          </div>
        </div>
        
        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {/* Related Tweets Tab */}
          {activeTab === 'tweets' && (
            <div className="p-6 h-full overflow-y-auto">
              {/* Keywords Section */}
              <div className="mb-6">
                <h3 className="text-sm font-medium mb-3">Topic Keywords</h3>
                <div className="flex flex-wrap gap-2">
                  <Badge
                    variant={selectedKeyword === null ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => setSelectedKeyword(null)}
                  >
                    All ({topic.related_videos.length})
                  </Badge>
                  {topic.keywords.slice(0, 10).map((keyword, idx) => (
                    <Badge
                      key={idx}
                      variant={selectedKeyword === keyword.word ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => setSelectedKeyword(
                        selectedKeyword === keyword.word ? null : keyword.word
                      )}
                    >
                      {keyword.word}
                      <span className="ml-1 text-xs opacity-70">
                        ({keyword.weight.toFixed(2)})
                      </span>
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Tweets List */}
              <div>
                <h3 className="text-sm font-medium mb-3">
                  {selectedKeyword 
                    ? `Tweets containing "${selectedKeyword}"` 
                    : "All Related Tweets"
                  } ({filteredTweets.length})
                </h3>
                
                {loadingTweets.size > 0 && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading {loadingTweets.size} tweet{loadingTweets.size > 1 ? 's' : ''}...
                  </div>
                )}
                
                {sortedTweets.length > 0 ? (
                  <div className="space-y-4">
                    {sortedTweets.map((tweet, idx) => {
                      const tweetData = tweetDetails.get(tweet.video_id);
                      const isLoading = loadingTweets.has(tweet.video_id);
                      
                      return (
                        <div key={idx} className="border rounded-lg p-4 bg-gray-50">
                          <div className="flex justify-between items-start gap-4">
                            <div className="flex-1 space-y-2">
                              <div className="flex items-center gap-2">
                                <Badge variant="secondary" className="text-xs">
                                  {(tweet.probability * 100).toFixed(1)}% match
                                </Badge>
                                <h4 className="font-medium text-sm line-clamp-2">
                                  {tweet.title || 'No title available'}
                                </h4>
                              </div>
                              
                              {isLoading ? (
                                <div className="flex items-center gap-2 text-sm text-gray-500">
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  Loading tweet details...
                                </div>
                              ) : tweetData ? (
                                <div className="space-y-2">
                                  {(tweetData.author_name || tweetData.author_username) && (
                                    <p className="text-sm font-medium text-gray-800">
                                      {tweetData.author_name} 
                                      {tweetData.author_username && (
                                        <span className="text-gray-500 font-normal">
                                          @{tweetData.author_username}
                                        </span>
                                      )}
                                    </p>
                                  )}
                                  
                                  {tweetData.full_text && (
                                    <div className="text-sm text-gray-700 whitespace-pre-wrap">
                                      {highlightKeywords(tweetData.full_text)}
                                    </div>
                                  )}
                                  
                                  <div className="flex items-center gap-4 text-xs text-gray-500">
                                    {tweetData.retweet_count !== undefined && (
                                      <span>🔄 {tweetData.retweet_count}</span>
                                    )}
                                    {tweetData.like_count !== undefined && (
                                      <span>❤️ {tweetData.like_count}</span>
                                    )}
                                    {tweetData.reply_count !== undefined && (
                                      <span>💬 {tweetData.reply_count}</span>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <p className="text-sm text-muted-foreground italic">
                                  Tweet content not available
                                </p>
                              )}
                              
                              {tweetData?.created_at && (
                                <p className="text-xs text-muted-foreground mt-2">
                                  {new Date(tweetData.created_at).toLocaleDateString()} {new Date(tweetData.created_at).toLocaleTimeString()}
                                </p>
                              )}
                            </div>
                            
                            <Button
                              variant="outline"
                              size="sm"
                              asChild
                              className="shrink-0"
                            >
                              <a
                                href={tweet.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1"
                              >
                                <ExternalLink className="h-3 w-3" />
                                View Tweet
                              </a>
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <MessageSquare className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <p>No related tweets found for this topic</p>
                  </div>
                )}
              </div>
            </div>
          )}
          
          {/* Trends Tab - Always render to preload, control visibility */}
          <div className={activeTab === 'askbot' ? '' : 'hidden'}>
            <AskMyBotWithTweets 
              selectedTopic={topic}
            />
          </div>
        </div>
      </div>
    </div>
  );
}