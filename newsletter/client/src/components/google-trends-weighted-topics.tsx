import { Button } from "@/components/ui/button";
import { Bot, ExternalLink } from "lucide-react";

interface RelatedQuery {
  query: string;
  value: number;
  formatted_value: string;
  link: string;
}

interface TrendsData {
  related_queries?: {
    top?: RelatedQuery[];
    rising?: RelatedQuery[];
  };
}

interface GoogleTrendsWeightedTopicsProps {
  data: TrendsData | undefined;
  onQueryClick?: (query: RelatedQuery, index: number) => void;
  loading?: boolean;
  topic: string;
}

// Helper function to get color based on query value
const getColorFromValue = (value: number, maxValue: number, isRising: boolean = false) => {
  const intensity = Math.min(1, value / maxValue);
  
  if (isRising) {
    // Rising queries use green shades
    if (intensity > 0.8) return 'bg-green-600 text-white';
    if (intensity > 0.6) return 'bg-green-500 text-white';
    if (intensity > 0.4) return 'bg-green-400 text-white';
    if (intensity > 0.2) return 'bg-green-300 text-gray-800';
    return 'bg-green-200 text-gray-700';
  } else {
    // Top queries use blue shades (like podcasts)
    if (intensity > 0.8) return 'bg-blue-600 text-white';
    if (intensity > 0.6) return 'bg-blue-500 text-white';
    if (intensity > 0.4) return 'bg-blue-400 text-white';
    if (intensity > 0.2) return 'bg-blue-300 text-gray-800';
    return 'bg-blue-200 text-gray-700';
  }
};

export function GoogleTrendsWeightedTopics({ data, onQueryClick, loading, topic }: GoogleTrendsWeightedTopicsProps) {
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

  if (!data?.related_queries) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p>No trending queries available for {topic}</p>
      </div>
    );
  }

  const { top = [], rising = [] } = data.related_queries;
  
  // Combine and prioritize rising queries, then top queries
  const allQueries = [
    ...rising.map(q => ({ ...q, isRising: true })),
    ...top.map(q => ({ ...q, isRising: false }))
  ].slice(0, 40); // Take only first 40 to fill the grid

  if (allQueries.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <p>No related queries found for {topic}</p>
      </div>
    );
  }

  // Calculate max value for normalization
  const values = allQueries.map(query => query.value || 0);
  const maxValue = Math.max(...values);

  return (
    <div className="space-y-4">
      {/* 40 query boxes in 8 rows of 5 */}
      <div className="overflow-x-auto">
        <div className="grid grid-cols-5 gap-3 min-w-full">
          {Array.from({ length: 40 }).map((_, index) => {
            const query = allQueries[index];
            
            if (!query) {
              return (
                <div key={index} className="h-20 border border-gray-200 rounded-lg bg-gray-50 flex items-center justify-center">
                  <span className="text-gray-400 text-sm">-</span>
                </div>
              );
            }

            const value = query.value || 0;
            const colorClass = getColorFromValue(value, maxValue, query.isRising);
            
            return (
              <div 
                key={index}
                className={`h-20 rounded-lg border-2 border-white p-2 cursor-pointer hover:opacity-80 transition-all ${colorClass} relative`}
                onClick={() => onQueryClick?.(query, index)}
                title={`${query.query} - ${query.formatted_value} (${query.isRising ? 'Rising' : 'Top'})`}
              >
                {/* Query number and type indicator */}
                <div className="flex justify-between items-start mb-1">
                  <span className="text-xs font-bold opacity-90">
                    {index + 1}
                  </span>
                  <span className="text-xs font-medium opacity-90">
                    {query.isRising ? '↗' : '🔥'}
                  </span>
                </div>
                
                {/* Query text */}
                <div className="text-xs font-medium leading-tight">
                  <div className="line-clamp-2 break-words">
                    {query.query}
                  </div>
                </div>

                {/* Value indicator */}
                <div className="absolute bottom-1 right-1 text-xs opacity-70">
                  {query.formatted_value}
                </div>

                {/* External link indicator */}
                {query.link && (
                  <div className="absolute top-1 right-1">
                    <ExternalLink className="w-3 h-3 opacity-70" />
                  </div>
                )}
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
            const topQueries = allQueries
              .slice(0, 10)
              .map(query => query.query)
              .join(', ');
            if (topQueries) {
              window.location.href = `/ask?q=${encodeURIComponent(`${topic} trends: ${topQueries}`)}`;
            }
          }}
          className="px-6 py-2"
        >
          <Bot className="w-4 h-4 mr-2" />
          Ask MyBot about {topic} Trends
        </Button>
      </div>
    </div>
  );
}