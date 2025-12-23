import { Button } from "@/components/ui/button";
import { Bot, MessageSquare } from "lucide-react";

interface TwitterTopic {
  topic_id?: number;
  top_keywords?: string[];
  keywords?: any[];
  related_videos?: any[];
  weight?: number;
}

interface TwitterWeightedTopicsProps {
  topics: TwitterTopic[];
  onTopicClick: (topic: any, index: number) => void;
  loading?: boolean;
}

// Helper function to get color based on tweet count and keywords
const getColorFromTopic = (topic: TwitterTopic, maxTweets: number) => {
  const tweetCount = topic.related_videos?.length || 0;
  const hasKeywords = (topic.top_keywords && topic.top_keywords.length > 0) || 
                     (topic.keywords && topic.keywords.length > 0);
  
  if (!hasKeywords && tweetCount === 0) {
    return 'bg-gray-200 text-gray-500'; // Empty/no data
  }
  
  // Calculate intensity based on tweet count
  const intensity = maxTweets > 0 ? Math.min(1, tweetCount / maxTweets) : 0.5;
  
  if (intensity > 0.8) return 'bg-blue-600 text-white'; // High activity - blue (Twitter theme)
  if (intensity > 0.6) return 'bg-blue-500 text-white'; // Medium-high activity
  if (intensity > 0.4) return 'bg-blue-400 text-white'; // Medium activity  
  if (intensity > 0.2) return 'bg-blue-300 text-gray-800'; // Medium-low activity
  return 'bg-blue-200 text-gray-700'; // Low activity - light blue
};

export function TwitterWeightedTopics({ topics, onTopicClick, loading }: TwitterWeightedTopicsProps) {
  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="grid grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, j) => (
              <div key={j} className="h-20 bg-gray-200 rounded animate-pulse"></div>
            ))}
          </div>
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

  // Calculate max tweet count for normalization
  const tweetCounts = topics.map(topic => topic.related_videos?.length || 0);
  const maxTweets = Math.max(...tweetCounts);

  return (
    <div className="space-y-4">
      {/* 30 topic boxes in 6 rows of 5 */}
      <div className="overflow-x-auto">
        <div className="grid grid-cols-5 gap-3 min-w-full">
          {Array.from({ length: 30 }).map((_, index) => {
            const topic = topics[index];
            
            if (!topic) {
              return (
                <div key={index} className="h-20 border border-gray-200 rounded-lg bg-gray-50 flex items-center justify-center">
                  <span className="text-gray-400 text-sm">-</span>
                </div>
              );
            }

            const colorClass = getColorFromTopic(topic, maxTweets);
            const tweetCount = topic.related_videos?.length || 0;
            const hasTweets = tweetCount > 0;
            
            // Get keywords from either format
            const keywords = topic.top_keywords && Array.isArray(topic.top_keywords) 
              ? topic.top_keywords
              : topic.keywords && Array.isArray(topic.keywords) 
                ? topic.keywords.map((k: any) => typeof k === 'string' ? k : (k.word || k))
                : [];
            
            return (
              <div 
                key={index}
                className={`h-20 rounded-lg border-2 border-white p-2 cursor-pointer hover:opacity-80 transition-all ${colorClass}`}
                onClick={() => hasTweets && onTopicClick(topic, index)}
                title={hasTweets ? `View ${tweetCount} related tweet(s)` : `Topic ${index + 1}: ${keywords.slice(0, 3).join(', ')}`}
              >
                {/* Topic number and tweet indicator */}
                <div className="flex justify-between items-start mb-1">
                  <span className="text-xs font-bold opacity-90">
                    {topic.topic_id || (index + 1)}
                  </span>
                  {hasTweets && (
                    <div className="flex items-center gap-1">
                      <MessageSquare className="w-3 h-3 opacity-90" />
                      <span className="text-xs font-medium opacity-90">
                        {tweetCount}
                      </span>
                    </div>
                  )}
                </div>
                
                {/* Keywords */}
                <div className="text-xs font-medium leading-tight">
                  {keywords.length > 0 ? (
                    keywords.slice(0, 3).map((keyword, i) => (
                      <div key={i} className="truncate">
                        {i === 0 ? (
                          <span className="font-bold">{keyword}</span>
                        ) : (
                          keyword
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="opacity-70">No keywords</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Global Ask MyBot Button */}
      <div className="mt-6 text-center">
        <Button
          variant="outline"
          onClick={() => {
            const allKeywords = topics
              .slice(0, 10)
              .map(topic => {
                const keywords = topic.top_keywords && Array.isArray(topic.top_keywords) 
                  ? topic.top_keywords
                  : topic.keywords && Array.isArray(topic.keywords) 
                    ? topic.keywords.map((k: any) => typeof k === 'string' ? k : (k.word || k))
                    : [];
                return keywords[0];
              })
              .filter(Boolean);
            
            const uniqueKeywords = Array.from(new Set(allKeywords)).slice(0, 10);
            if (uniqueKeywords.length > 0) {
              window.location.href = `/ask?q=${encodeURIComponent(uniqueKeywords.join(', '))}`;
            }
          }}
          className="px-4 py-2"
        >
          <Bot className="w-4 h-4 mr-2" />
          Ask MyBot About All Twitter Topics
        </Button>
      </div>
    </div>
  );
}