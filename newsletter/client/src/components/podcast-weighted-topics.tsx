import { Button } from "@/components/ui/button";
import { Bot, Loader2, Headphones } from "lucide-react";

interface WeightedTopic {
  topic_id: number;
  top_keywords: string[];
  weight?: number;
  related_videos: any[];
}

interface PodcastWeightedTopicsProps {
  topics: WeightedTopic[];
  onTopicClick: (topic: any, index: number) => void;
  loading?: boolean;
}

// Helper function to get color based on weight
const getColorFromWeight = (weight: number, maxWeight: number) => {
  const intensity = Math.min(1, weight / maxWeight);
  
  if (intensity > 0.8) return 'bg-green-600 text-white'; // High weight - dark green
  if (intensity > 0.6) return 'bg-green-500 text-white'; // Medium-high weight
  if (intensity > 0.4) return 'bg-green-400 text-white'; // Medium weight  
  if (intensity > 0.2) return 'bg-green-300 text-gray-800'; // Medium-low weight
  return 'bg-green-200 text-gray-700'; // Low weight - light green
};

export function PodcastWeightedTopics({ topics, onTopicClick, loading }: PodcastWeightedTopicsProps) {
  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 8 }).map((_, i) => (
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

  // Calculate max weight for normalization
  const weights = topics.map(topic => topic.weight || 0);
  const maxWeight = Math.max(...weights);

  return (
    <div className="space-y-4">
      {/* 40 topic boxes in 8 rows of 5 */}
      <div className="overflow-x-auto">
        <div className="grid grid-cols-5 gap-3 min-w-full">
          {topics
            .filter((topic: any) => topic && (topic.related_videos?.length || 0) > 0)
            .map((topic: any, index: number) => {
            const podcastCount = topic.related_videos?.length || 0;
            const weight = topic.weight || 0;
            const colorClass = getColorFromWeight(weight, maxWeight);
            
            return (
              <div 
                key={index}
                className={`h-20 rounded-lg border-2 border-white p-2 cursor-pointer hover:opacity-80 transition-all ${colorClass}`}
                onClick={() => onTopicClick(topic, index)}
                title={`View ${podcastCount} related podcast${podcastCount !== 1 ? 's' : ''}`}
              >
                {/* Topic number and podcast indicator */}
                <div className="flex justify-between items-start mb-1">
                  <span className="text-xs font-bold opacity-90">
                    {index + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <Headphones className="w-3 h-3 opacity-90" />
                    <span className="text-xs font-medium opacity-90">
                      {podcastCount}
                    </span>
                  </div>
                </div>
                
                {/* Keywords with weights */}
                <div className="text-xs font-medium leading-tight">
                  {topic.top_keywords && Array.isArray(topic.top_keywords) ? (
                    topic.top_keywords.slice(0, 3).map((keyword: string, i: number) => (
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
              .map(topic => topic.top_keywords?.[0])
              .filter(Boolean)
              .join(', ');
            if (allKeywords) {
              window.location.href = `/ask?q=${encodeURIComponent(allKeywords)}`;
            }
          }}
          className="px-6 py-2"
        >
          <Bot className="w-4 h-4 mr-2" />
          Ask MyBot about All Topics
        </Button>
      </div>
    </div>
  );
}