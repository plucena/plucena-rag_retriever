import React, { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable } from "@/components/data-table";
import { RecordModal } from "@/components/record-modal";
import { YoutubeVideoModal } from "@/components/youtube-video-modal";
import { AskMyBotModal } from "@/components/ask-mybot-modal";

// Component to handle Ask MyBot with transcriptions
function AskMyBotWithTranscriptions({ selectedTopic }: { selectedTopic: any }) {
  const [transcriptionsQuery, setTranscriptionsQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchTranscriptionsAndBuildQuery = async () => {
      setIsLoading(true);
      
      // Get the main keyword
      const keywords = selectedTopic.top_keywords || selectedTopic.keywords;
      let mainKeyword = '';
      if (keywords && Array.isArray(keywords) && keywords.length > 0) {
        const keywordList = keywords.map((k: any) => typeof k === 'string' ? k : (k.word || k));
        mainKeyword = keywordList[0];
      } else {
        mainKeyword = `Topic ${selectedTopic.topic_id || 'N/A'}`;
      }
      
      // Simple prompt exactly as requested
      let query = `show me trends in 1024 characters`;

      // Fetch actual transcriptions for related videos and append all of them
      const relatedVideos = selectedTopic.related_videos;
      if (relatedVideos && Array.isArray(relatedVideos) && relatedVideos.length > 0) {
        // CRITICAL: Limit videos to prevent token overflow (1.4M tokens -> 1M limit)
        const limitedVideos = relatedVideos.slice(0, 2); // Only process 2 videos max
        const transcriptionPromises = limitedVideos.map(async (video: any, index: number) => {
          try {
            const response = await fetch(`/api/youtube-transcriptions/${encodeURIComponent(video.video_id)}`);
            if (response.ok) {
              const transcriptionData = await response.json();
              return {
                index: index + 1,
                title: video.title || 'Untitled',
                transcription: (transcriptionData.transcription || transcriptionData.summary || 'No transcription available').substring(0, 500) // Limit to 500 chars max
              };
            }
          } catch (error) {
            console.error(`Failed to fetch transcription for video ${video.video_id}:`, error);
          }
          return null;
        });

        const transcriptions = await Promise.all(transcriptionPromises);
        const validTranscriptions = transcriptions.filter(t => t !== null);

        if (validTranscriptions.length > 0) {
          // Add LIMITED video transcriptions to prevent token overflow
          query += `\n\nVideo Excerpts (showing ${validTranscriptions.length} of ${relatedVideos.length} videos):\n`;
          validTranscriptions.forEach((trans: any) => {
            query += `\nVideo ${trans.index} - ${trans.title}:\n${trans.transcription}${trans.transcription.length >= 500 ? '...' : ''}\n`;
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
      <div className="h-full flex items-center justify-center">
        <div className="flex items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span>Fetching video transcriptions...</span>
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
        initialMessage={transcriptionsQuery}
      />
    </div>
  );
}

// Component for individual podcast episode cards
function PodcastEpisodeCard({ episode, episodeGuid }: { episode: any, episodeGuid: string }) {
  const [episodeData, setEpisodeData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEpisodeData = async () => {
      try {
        const response = await fetch(`/api/podcasts/${encodeURIComponent(episodeGuid)}`);
        if (response.ok) {
          const data = await response.json();
          setEpisodeData(data);
        }
      } catch (error) {
        console.error('Failed to fetch episode data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchEpisodeData();
  }, [episodeGuid]);

  return (
    <div className="border rounded-lg p-4 hover:bg-gray-50">
      <div className="flex items-start gap-4">
        {/* Podcast Icon */}
        <div className="flex-shrink-0">
          <div className="w-32 h-24 bg-green-200 rounded flex items-center justify-center">
            <Headphones className="h-8 w-8 text-green-600" />
          </div>
        </div>
        
        {/* Content */}
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-gray-900 mb-2">
            {episodeData?.episode_title || episode.title || `Episode ${episodeGuid}`}
          </h4>
          
          {/* Summary from Database */}
          {loading ? (
            <div className="text-sm text-gray-500 mb-3 italic">
              Loading episode details...
            </div>
          ) : episodeData?.episode_summary && episodeData.episode_summary.trim() !== '' ? (
            <div className="text-sm text-gray-700 mb-3 whitespace-pre-wrap">
              <div className="font-medium text-xs text-gray-500 mb-1">Episode Summary:</div>
              {episodeData.episode_summary.length > 300 
                ? episodeData.episode_summary.substring(0, 300) + '...' 
                : episodeData.episode_summary}
            </div>
          ) : episodeData?.episode_description && episodeData.episode_description.trim() !== '' ? (
            <div className="text-sm text-gray-700 mb-3 whitespace-pre-wrap">
              <div className="font-medium text-xs text-gray-500 mb-1">Episode Description:</div>
              {episodeData.episode_description.length > 300 
                ? episodeData.episode_description.substring(0, 300) + '...' 
                : episodeData.episode_description}
            </div>
          ) : (
            <div className="text-sm text-gray-500 mb-3 italic">
              Episode content not available in database
            </div>
          )}
          
          {/* Episode Details */}
          <div className="space-y-1 mb-3">
            {episode.probability && (
              <p className="text-xs text-gray-500">
                Relevance: {(episode.probability * 100).toFixed(1)}%
              </p>
            )}
            {episodeData?.feed_author && (
              <p className="text-xs text-gray-500">
                Author: {episodeData.feed_author}
              </p>
            )}
          </div>
          
          {/* Action Links */}
          <div className="flex gap-4 flex-wrap">
            {(episodeData?.episode_link || episode.url) && (
              <a
                href={episodeData?.episode_link || episode.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm text-primary hover:text-primary/80 underline"
              >
                Listen to Episode
                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Component to handle Ask MyBot with podcast episodes
function AskMyBotWithPodcasts({ selectedTopic }: { selectedTopic: any }) {
  const [podcastsQuery, setPodcastsQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchPodcastsAndBuildQuery = async () => {
      setIsLoading(true);
      
      // Get the main keyword
      const keywords = selectedTopic.top_keywords || selectedTopic.keywords;
      let mainKeyword = '';
      if (keywords && Array.isArray(keywords) && keywords.length > 0) {
        const keywordList = keywords.map((k: any) => typeof k === 'string' ? k : (k.word || k));
        mainKeyword = keywordList[0];
      } else {
        mainKeyword = `Topic ${selectedTopic.topic_id || 'N/A'}`;
      }
      
      // Simple prompt exactly as requested
      let query = `show me trends in 1024 characters`;

      // Fetch actual podcast episodes for related episodes and append all of them
      const relatedEpisodes = selectedTopic.related_videos; // Note: API still calls them 'related_videos'
      if (relatedEpisodes && Array.isArray(relatedEpisodes) && relatedEpisodes.length > 0) {
        // CRITICAL: Limit episodes to prevent token overflow
        const limitedEpisodes = relatedEpisodes.slice(0, 2); // Only process 2 episodes max
        const episodePromises = limitedEpisodes.map(async (episode: any, index: number) => {
          try {
            const response = await fetch(`/api/podcasts/${encodeURIComponent(episode.video_id)}`);
            if (response.ok) {
              const episodeData = await response.json();
              return {
                index: index + 1,
                title: episode.title || episodeData.episode_title || 'Untitled',
                summary: episodeData.episode_summary && episodeData.episode_summary.trim() !== '' 
                  ? episodeData.episode_summary.substring(0, 500)
                  : episodeData.episode_description && episodeData.episode_description.trim() !== ''
                  ? episodeData.episode_description.substring(0, 500)
                  : episodeData.episode_title || 'Episode details not available'
              };
            }
          } catch (error) {
            console.error(`Failed to fetch episode data for ${episode.video_id}:`, error);
          }
          return null;
        });

        const episodes = await Promise.all(episodePromises);
        const validEpisodes = episodes.filter(t => t !== null);

        if (validEpisodes.length > 0) {
          // Add LIMITED episode summaries to prevent token overflow
          query += `\n\nPodcast Excerpts (showing ${validEpisodes.length} of ${relatedEpisodes.length} episodes):\n`;
          validEpisodes.forEach((ep: any) => {
            query += `\nEpisode ${ep.index} - ${ep.title}:\n${ep.summary}${ep.summary.length >= 500 ? '...' : ''}\n`;
          });
        }
      }

      setPodcastsQuery(query);
      setIsLoading(false);
    };

    fetchPodcastsAndBuildQuery();
  }, [selectedTopic]);

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin text-green-500" />
          <span>Fetching podcast episodes...</span>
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
        initialMessage={podcastsQuery}
      />
    </div>
  );
}

import { TranscriptionModal } from "@/components/transcription-modal";
import { TrendingTermsModal } from "@/components/trending-terms-modal";
import { TweetsTopicModal } from "@/components/tweets-topic-modal";
import { LinkedInTopicModal } from "@/components/linkedin-topic-modal";
import { TikTokTopicModal } from "@/components/tiktok-topic-modal";
import { TwitterWeightedTopics } from "@/components/twitter-weighted-topics";
import { PodcastWeightedTopics } from "@/components/podcast-weighted-topics";
import { YouTubeWeightedTopics } from "@/components/youtube-weighted-topics";
import { 
  Search,
  Download,
  Plus,
  Filter,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Bot,
  Loader2,
  Video,
  FileText,
  MessageSquare,
  Headphones,
  Users
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface TableViewProps {
  table: string;
}

const tableConfig = {
  linkedin: {
    name: "LinkedIn Posts",
    description: "Manage and view LinkedIn posts data",
    endpoint: "/api/linkedin",
    primaryKey: "post_urn"
  },
  podcasts: {
    name: "Podcast Data", 
    description: "Manage and view podcast episodes data",
    endpoint: "/api/podcasts",
    primaryKey: "episode_guid"
  },
  tweets: {
    name: "Tweets",
    description: "Manage and view tweets data", 
    endpoint: "/api/tweets",
    primaryKey: "id"
  },
  "youtube-transcriptions": {
    name: "YouTube Videos",
    description: "Manage and view YouTube video data",
    endpoint: "/api/youtube-transcriptions", 
    primaryKey: "videoid"
  },
  "youtube-videos": {
    name: "YouTube Videos",
    description: "Manage and view YouTube videos data",
    endpoint: "/api/youtube-videos",
    primaryKey: "videoid"
  },
  "youtube-queue": {
    name: "YouTube Queue",
    description: "View unparsed YouTube videos in the processing queue",
    endpoint: "/api/youtube-queue",
    primaryKey: "videoid"
  },
  "tiktok-queue": {
    name: "TikTok Queue",
    description: "View unparsed TikTok videos in the processing queue",
    endpoint: "/api/tiktok-queue",
    primaryKey: "videoid"
  },
  "tiktok-transcriptions": {
    name: "TikTok Transcriptions",
    description: "Manage and view TikTok video transcriptions",
    endpoint: "/api/tiktok-transcriptions",
    primaryKey: "videourl"
  }
};

export default function TableView({ table }: TableViewProps) {
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [limit] = useState(table.includes('youtube') ? 40 : 50);
  const [sortBy, setSortBy] = useState("");
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isYoutubeModalOpen, setIsYoutubeModalOpen] = useState(false);
  const [isAskMyBotModalOpen, setIsAskMyBotModalOpen] = useState(false);
  const [isTranscriptionModalOpen, setIsTranscriptionModalOpen] = useState(false);
  const [isTrendingModalOpen, setIsTrendingModalOpen] = useState(false);
  const [selectedTrendingTerm, setSelectedTrendingTerm] = useState<string>("");
  const [isTopicVideosModalOpen, setIsTopicVideosModalOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<any>(null);
  const [activeTopicTab, setActiveTopicTab] = useState<'videos' | 'askbot'>('askbot');
  const [isTweetsTopicModalOpen, setIsTweetsTopicModalOpen] = useState(false);
  const [selectedTweetsTopic, setSelectedTweetsTopic] = useState<any>(null);
  const [selectedTopicIndex, setSelectedTopicIndex] = useState<number>(-1);
  const [isPodcastsTopicModalOpen, setIsPodcastsTopicModalOpen] = useState(false);
  const [selectedPodcastsTopic, setSelectedPodcastsTopic] = useState<any>(null);
  const [isLinkedInTopicModalOpen, setIsLinkedInTopicModalOpen] = useState(false);
  const [selectedLinkedInTopic, setSelectedLinkedInTopic] = useState<any>(null);
  const [isTikTokTopicModalOpen, setIsTikTokTopicModalOpen] = useState(false);
  const [selectedTikTokTopic, setSelectedTikTokTopic] = useState<any>(null);
  const [editingRecord, setEditingRecord] = useState<any>(null);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [selectedTranscription, setSelectedTranscription] = useState<any>(null);
  const [selectedWeek, setSelectedWeek] = useState<string>("");

  const { toast } = useToast();

  // Helper function to get ISO week number
  const getISOWeek = (date: Date) => {
    const target = new Date(date.valueOf());
    const dayNr = (date.getDay() + 6) % 7;
    target.setDate(target.getDate() - dayNr + 3);
    const firstThursday = target.valueOf();
    target.setMonth(0, 1);
    if (target.getDay() !== 4) {
      target.setMonth(0, 1 + ((4 - target.getDay()) + 7) % 7);
    }
    return 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);
  };

  // Calculate all weeks from week 34, 2025 to current date  
  // Pre-defined available weeks (no need for dynamic detection)
  const availableWeeks = [
    { label: 'Week 36, 2025', value: '2025-36', year: 2025, week: 36 },
    { label: 'Week 35, 2025', value: '2025-35', year: 2025, week: 35 },
    { label: 'Week 34, 2025', value: '2025-34', year: 2025, week: 34 }
  ];
  const podcastsAvailableWeeks = [
    { label: 'Week 36, 2025', value: '2025-36', year: 2025, week: 36 },
    { label: 'Week 35, 2025', value: '2025-35', year: 2025, week: 35 },
    { label: 'Week 34, 2025', value: '2025-34', year: 2025, week: 34 }
  ];
  const youtubeAvailableWeeks = [
    { label: 'Week 36, 2025', value: '2025-36', year: 2025, week: 36 },
    { label: 'Week 35, 2025', value: '2025-35', year: 2025, week: 35 },
    { label: 'Week 34, 2025', value: '2025-34', year: 2025, week: 34 }
  ];
  
  // No loading states needed since weeks are predefined
  const weeksLoading = false;
  const podcastsWeeksLoading = false;
  const youtubeWeeksLoading = false;

  // Set default week once on component mount
  useEffect(() => {
    if (!selectedWeek) {
      setSelectedWeek('2025-36'); // Default to most recent week
    }
  }, [selectedWeek]);
  
  // Set default selected week to the most recent
  useEffect(() => {
    let currentWeeks = availableWeeks;
    if (table === 'podcasts') currentWeeks = podcastsAvailableWeeks;
    if (table === 'youtube-transcriptions') currentWeeks = youtubeAvailableWeeks;
    
    if (currentWeeks.length > 0 && !selectedWeek) {
      setSelectedWeek(currentWeeks[0].value);
    }
  }, [availableWeeks, podcastsAvailableWeeks, youtubeAvailableWeeks, selectedWeek, table]);

  // No forced cache invalidation - let natural caching work to prevent constant reloading

  // Read search parameter from URL on component mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const searchParam = urlParams.get('search');
    if (searchParam) {
      setSearch(searchParam);
    }
  }, []);

  const config = tableConfig[table as keyof typeof tableConfig];
  
  if (!config) {
    return <div>Invalid table: {table}</div>;
  }

  const { data, isLoading, error } = useQuery({
    queryKey: [config.endpoint, { page, limit, search, sortBy, sortOrder }],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        search,
        ...(sortBy && { sortBy }),
        sortOrder
      });
      const response = await fetch(`${config.endpoint}?${params}`);
      if (!response.ok) throw new Error('Failed to fetch data');
      return response.json();
    }
  });

  // Fetch trending terms for YouTube transcriptions (Weekly)
  const { data: trendingData, isLoading: trendingLoading } = useQuery({
    queryKey: ['/api/youtube-trending-analysis-weekly', table, selectedWeek],
    queryFn: async () => {
      if (!selectedWeek) return null;
      
      const [year, week] = selectedWeek.split('-').map(Number);
      
      const response = await fetch('/proxy/youtube-trending-analysis-weekly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          n_topics: 40,
          max_features: 10000,
          start_week: week,
          start_year: year
        })
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to fetch YouTube weekly trending analysis: ${response.status} ${errorText.substring(0, 100)}`);
      }
      
      const data = await response.json();
      console.log('YouTube API Response for week', week, ':', {
        hasWeeklyResults: !!data.weekly_results,
        hasTopics: !!data.topics,
        hasDocumentAssignments: !!data.document_assignments,
        topLevelKeys: Object.keys(data).slice(0, 10),
        success: data.success,
        topicsLength: data.topics?.length || 0
      });
      
      // Extract topics from weekly_results structure
      let topics = null;
      let weekInfo = null;
      
      if (data.weekly_results) {
        // Get the current week data (2025-W35 format)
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
      } else if (data.topics && Array.isArray(data.topics)) {
        // Direct topics structure fallback
        console.log('Using direct topics structure, found', data.topics.length, 'topics');
        topics = data.topics;
        weekInfo = `Week ${week}, ${year}`;
      }
      
      // If weekly structure not found, use document_assignments structure (fallback)
      if (!topics && data.document_assignments) {
        const originalTopics = data.topics || [];
        const documentAssignments = data.document_assignments || [];
        
        // Create a map of video_id to summary from document_assignments
        const videoSummariesMap = new Map();
        documentAssignments.forEach((assignment: any) => {
          if (assignment.related_videos) {
            assignment.related_videos.forEach((video: any) => {
              if (video.video_id && video.summary) {
                videoSummariesMap.set(video.video_id, video);
              }
            });
          }
        });
        
        // Enrich original topics with video summaries
        topics = originalTopics.map((topic: any) => {
          if (topic.related_videos && Array.isArray(topic.related_videos)) {
            const enrichedVideos = topic.related_videos.map((video: any) => {
              const enrichedVideo = videoSummariesMap.get(video.video_id);
              return enrichedVideo || video; // Use enriched video if available, fallback to original
            });
            
            return {
              ...topic,
              related_videos: enrichedVideos
            };
          }
          return topic;
        });
      }
      
      // Return normalized structure
      return {
        topics: topics || [],
        week_info: weekInfo,
        success: data.success,
        originalData: data
      };
    },
    enabled: !!selectedWeek, // Always enabled when week is selected, regardless of current tab
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    staleTime: 24 * 60 * 60 * 1000, // Cache for 24 hours - trending data doesn't change
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false
  });

  // Fetch trending terms for Tweets (Weekly)
  const { data: tweetsTrendingData, isLoading: tweetsTrendingLoading, error: tweetsTrendingError } = useQuery({
    queryKey: ['/api/tweets-trending-analysis-weekly', table, selectedWeek],
    queryFn: async () => {
      if (!selectedWeek) return null;
      
      const [year, week] = selectedWeek.split('-').map(Number);
      
      const response = await fetch('/proxy/tweets-trending-analysis-weekly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          n_topics: 50,
          max_features: 10000,
          start_week: week,
          start_year: year
        })
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to fetch tweets weekly trending analysis: ${response.status} ${errorText.substring(0, 100)}`);
      }
      
      const data = await response.json();
      
      // Extract topics from weekly_results structure
      let topics = null;
      let weekInfo = null;
      
      if (data.weekly_results) {
        // Get the current week data (2025-W35 format)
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
      
      // Return normalized structure
      return {
        topics: topics || [],
        week_info: weekInfo,
        success: data.success,
        originalData: data
      };
    },
    enabled: !!selectedWeek, // Always enabled when week is selected, regardless of current tab
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    staleTime: 24 * 60 * 60 * 1000, // Cache for 24 hours - trending data doesn't change
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false
  });

  // Fetch trending terms for Podcasts (Weekly) - Enhanced retry mechanism
  const { data: podcastsTrendingData, isLoading: podcastsTrendingLoading, error: podcastsTrendingError, refetch: refetchPodcastsTrending } = useQuery({
    queryKey: ['/api/podcasts-trending-analysis-weekly', table, selectedWeek],
    queryFn: async () => {
      if (!selectedWeek) return null;
      
      const [year, week] = selectedWeek.split('-').map(Number);
      
      // Add timeout to the fetch request
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 45000); // 45 second timeout
      
      try {
        const response = await fetch('/proxy/podcasts-trending-analysis-weekly', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            n_topics: 40,
            max_features: 10000,
            start_week: week,
            start_year: year
          }),
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Failed to fetch podcasts weekly trending analysis: ${response.status} ${errorText.substring(0, 100)}`);
        }
        
        const data = await response.json();
        
        // Extract topics from weekly_results structure
        let topics = null;
        let weekInfo = null;
        
        if (data.weekly_results) {
          // Get the current week data (2025-W35 format)
          const weekKey = `${year}-W${week}`;
          
          if (data.weekly_results[weekKey]) {
            const weekData = data.weekly_results[weekKey];
            
            if (weekData.analysis_results && weekData.analysis_results.topics) {
              topics = weekData.analysis_results.topics;
              weekInfo = weekData.week_info || weekKey;
            } else if (weekData.topics) {
              topics = weekData.topics;
              weekInfo = weekData.week_info || weekKey;
            }
          } else {
            // Fallback: use first available week
            const availableWeeks = Object.keys(data.weekly_results);
            if (availableWeeks.length > 0) {
              const firstWeek = availableWeeks[0];
              const weekData = data.weekly_results[firstWeek];
              if (weekData && weekData.analysis_results && weekData.analysis_results.topics) {
                topics = weekData.analysis_results.topics;
                weekInfo = weekData.week_info || firstWeek;
              } else if (weekData && weekData.topics) {
                topics = weekData.topics;
                weekInfo = weekData.week_info || firstWeek;
              }
            }
          }
        }
        
        // Return normalized structure
        return {
          topics: topics || [],
          week_info: weekInfo,
          originalData: data
        };
      } catch (error) {
        clearTimeout(timeoutId);
        throw error;
      }
    },
    enabled: !!selectedWeek, // Re-enabled to test current API status
    retry: 5, // Increased retry count for podcasts
    retryDelay: (attemptIndex) => {
      // More aggressive initial retries, then back off
      if (attemptIndex === 0) return 1000;  // 1 second
      if (attemptIndex === 1) return 3000;  // 3 seconds  
      if (attemptIndex === 2) return 8000;  // 8 seconds
      return Math.min(15000 * (attemptIndex - 2), 45000); // 15s, 30s, 45s max
    },
    staleTime: 24 * 60 * 60 * 1000, // Cache for 24 hours - trending data doesn't change
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false
  });

  // Fetch trending terms for LinkedIn  
  const { data: linkedInTrendingData, isLoading: linkedInTrendingLoading, error: linkedInTrendingError } = useQuery({
    queryKey: ['/api/linkedin-trending-analysis', table],
    queryFn: async () => {
      const response = await fetch('/proxy/linkedin-trending-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          n_topics: 30,
          max_features: 2000,
          limit: 1185
        })
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to fetch LinkedIn trending analysis: ${response.status} ${errorText.substring(0, 100)}`);
      }
      
      const data = await response.json();
      
      // Process the LinkedIn trending data to structure topics with related posts
      const topics = data.topics || [];
      const documentAssignments = data.document_assignments || [];
      
      // Create a map of topic assignments from document_assignments
      const topicPostsMap = new Map();
      documentAssignments.forEach((assignment: any) => {
        const topicId = assignment.assigned_topic;
        if (!topicPostsMap.has(topicId)) {
          topicPostsMap.set(topicId, []);
        }
        
        // Each document assignment represents a LinkedIn post
        topicPostsMap.get(topicId).push({
          post_urn: assignment.video_id, // video_id contains the post URN
          title: assignment.title,
          url: assignment.url,
          probability: assignment.topic_probability || 0,
          summary: assignment.summary
        });
      });
      
      // Enrich topics with their related posts
      const enrichedTopics = topics.map((topic: any, index: number) => ({
        ...topic,
        topic_id: index + 1,
        related_videos: topicPostsMap.get(index) || []
      }));
      
      console.log("LinkedIn trending data processed:", {
        topics: enrichedTopics.length,
        firstTopic: enrichedTopics[0] ? {
          keywords: enrichedTopics[0].top_keywords,
          postsCount: enrichedTopics[0].related_videos?.length || 0
        } : null
      });
      
      return { topics: enrichedTopics };
    },
    enabled: table === 'linkedin',
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    staleTime: 24 * 60 * 60 * 1000, // Cache for 24 hours - trending data doesn't change
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false
  });

  // Fetch TikTok trending data (Weekly)
  const { data: tikTokTrendingData, isLoading: tikTokTrendingLoading, error: tikTokTrendingError } = useQuery({
    queryKey: ['/api/tiktok-trending-analysis-weekly', table, selectedWeek],
    queryFn: async () => {
      if (!selectedWeek) return null;
      
      const [year, week] = selectedWeek.split('-').map(Number);

      const response = await fetch('/proxy/tiktok-trending-analysis-weekly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          n_topics: 40,
          max_features: 5000,
          start_week: week,
          start_year: year
        })
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to fetch TikTok weekly trending analysis: ${response.status} ${errorText.substring(0, 100)}`);
      }
      
      const data = await response.json();
      
      // Extract topics from weekly_results structure
      let topics = null;
      let weekInfo = null;
      
      if (data.weekly_results) {
        // Get the current week data (2025-W35 format)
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
      
      // Return normalized structure
      return {
        topics: topics || [],
        week_info: weekInfo,
        success: data.success,
        originalData: data
      };
    },
    enabled: table === 'tiktok-transcriptions' && !!selectedWeek,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    staleTime: 24 * 60 * 60 * 1000, // Cache for 24 hours - trending data doesn't change
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `${config.endpoint}/${encodeURIComponent(id)}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [config.endpoint] });
      toast({
        title: "Success",
        description: "Record deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error", 
        description: error.message || "Failed to delete record",
        variant: "destructive",
      });
    }
  });

  const handleDelete = async (record: any) => {
    if (confirm('Are you sure you want to delete this record?')) {
      const id = record[config.primaryKey];
      deleteMutation.mutate(id);
    }
  };

  const handleEdit = (record: any) => {
    setEditingRecord(record);
    setIsModalOpen(true);
  };

  const handleAdd = () => {
    setEditingRecord(null);
    setIsModalOpen(true);
  };

  const handleExport = async (format: 'json' | 'csv' = 'json') => {
    try {
      const response = await fetch(`/api/export/${table}?format=${format}`);
      if (!response.ok) throw new Error('Failed to export data');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `${table}_${new Date().toISOString().split('T')[0]}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      
      toast({
        title: "Export Complete",
        description: `Data exported as ${format.toUpperCase()}`,
      });
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Failed to export data",
        variant: "destructive",
      });
    }
  };

  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
  };

  const handleAskMyBot = (transcription: any) => {
    // Store transcription content and video URL in sessionStorage
    const prefilledMessage = `



---

Video Transcription:
${transcription.transcription || transcription.content || JSON.stringify(transcription)}`;
    
    sessionStorage.setItem('askMyBotPrefill', prefilledMessage);
    sessionStorage.setItem('askMyBotVideoUrl', transcription.url || '');
    window.location.href = '/ask';
  };

  const handleViewTranscription = (transcription: any) => {
    setSelectedTranscription(transcription);
    setIsTranscriptionModalOpen(true);
  };

  const handleTrendingTermClick = (term: string) => {
    setSelectedTrendingTerm(term);
    setIsTrendingModalOpen(true);
  };

  const handleTopicVideosClick = (topic: any) => {
    setSelectedTopic(topic);
    setIsTopicVideosModalOpen(true);
  };

  const handleTweetsTopicClick = (topic: any, topicIndex: number) => {
    setSelectedTweetsTopic(topic);
    setSelectedTopicIndex(topicIndex);
    setIsTweetsTopicModalOpen(true);
  };

  const handlePodcastsTopicClick = (topic: any, topicIndex: number) => {
    setSelectedPodcastsTopic(topic);
    setSelectedTopicIndex(topicIndex);
    setIsPodcastsTopicModalOpen(true);
  };

  const handleLinkedInTopicClick = (topic: any, topicIndex: number) => {
    setSelectedLinkedInTopic(topic);
    setSelectedTopicIndex(topicIndex);
    setIsLinkedInTopicModalOpen(true);
  };

  const handleTikTokTopicClick = (topic: any, topicIndex: number) => {
    setSelectedTikTokTopic(topic);
    setSelectedTopicIndex(topicIndex);
    setIsTikTokTopicModalOpen(true);
  };

  const totalPages = Math.ceil((data?.total || 0) / limit);

  return (
    <>
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {/* Add Video Button for YouTube Queue */}
            {table === "youtube-queue" && (
              <Button onClick={() => setIsYoutubeModalOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Add Video
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 p-6 overflow-auto">
        <div className="space-y-6">
          {/* Trending Topics Section - Only for YouTube Videos */}
          {table === 'youtube-transcriptions' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">News Room</h3>
                {(trendingLoading || youtubeWeeksLoading) && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
                {youtubeWeeksLoading && <span className="text-blue-600 text-sm ml-2">Detecting available weeks...</span>}
              </div>
              
              <Tabs value={selectedWeek} onValueChange={setSelectedWeek} className="w-full">
                {youtubeWeeksLoading ? (
                  <div className="text-center py-12">
                    <div className="inline-flex items-center gap-3">
                      <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                      <div className="text-left">
                        <p className="text-gray-700 font-medium">Setting up week analysis...</p>
                        <p className="text-gray-500 text-sm">Detecting which weeks have trending data</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <TabsList className={`grid w-full mb-6 ${youtubeAvailableWeeks.length === 3 ? 'grid-cols-3' : youtubeAvailableWeeks.length === 2 ? 'grid-cols-2' : 'grid-cols-4'}`}>
                      {youtubeAvailableWeeks.map((week) => (
                        <TabsTrigger key={week.value} value={week.value} className="text-xs px-2">
                          {week.label}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                    
                    {youtubeAvailableWeeks.map((week) => (
                      <TabsContent key={week.value} value={week.value} className="mt-0">
                        {trendingLoading ? (
                          <div className="flex items-center justify-center py-20">
                            <div className="text-center">
                              <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4 text-blue-500" />
                              <p className="text-gray-600">Loading trending topics for {week.label}...</p>
                            </div>
                          </div>
                        ) : (trendingData?.topics && Array.isArray(trendingData.topics) && trendingData.topics.length > 0) ? (
                          <YouTubeWeightedTopics
                            topics={trendingData.topics}
                            onTopicClick={handleTopicVideosClick}
                            loading={trendingLoading}
                            handleViewTranscription={handleViewTranscription}
                            selectedWeek={selectedWeek}
                          />
                        ) : (
                          <div className="text-center text-gray-500 py-8">
                            <TrendingUp className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                            <h3 className="text-lg font-medium mb-2">No YouTube trending data available for {week.label}</h3>
                            <p className="text-sm">Try selecting a different week or check your connection</p>
                          </div>
                        )}
                      </TabsContent>
                    ))}
                  </>
                )}
              </Tabs>
            </div>
          )}

          {/* Trending Topics Section - Only for Tweets */}
          {table === 'tweets' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">Twitter Trending Topics by MyAlgorithm V.0.1 (Weekly Analysis)</h3>
                {tweetsTrendingLoading && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
                {tweetsTrendingError && <span className="text-red-500 text-sm ml-2">Error loading</span>}
                {weeksLoading && <span className="text-blue-600 text-sm ml-2">Detecting available weeks...</span>}
              </div>
              
              <Tabs value={selectedWeek} onValueChange={setSelectedWeek} className="w-full">
                {weeksLoading ? (
                  <div className="text-center py-12">
                    <div className="inline-flex items-center gap-3">
                      <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                      <div className="text-left">
                        <p className="text-gray-700 font-medium">Setting up week analysis...</p>
                        <p className="text-gray-500 text-sm">Detecting which weeks have trending data</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <TabsList className={`grid w-full mb-6 ${availableWeeks.length === 3 ? 'grid-cols-3' : availableWeeks.length === 2 ? 'grid-cols-2' : 'grid-cols-4'}`}>
                      {availableWeeks.map((week) => (
                        <TabsTrigger key={week.value} value={week.value} className="text-xs px-2">
                          {week.label}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                    
                    {availableWeeks.map((week) => (
                  <TabsContent key={week.value} value={week.value} className="mt-0">
                    {tweetsTrendingLoading ? (
                      <div className="flex items-center justify-center py-20">
                        <div className="text-center">
                          <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4 text-blue-500" />
                          <p className="text-gray-600">Loading trending topics for {week.label}...</p>
                        </div>
                      </div>
                    ) : (tweetsTrendingData?.topics && Array.isArray(tweetsTrendingData.topics) && tweetsTrendingData.topics.length > 0) ? (
                      <TwitterWeightedTopics 
                        topics={tweetsTrendingData.topics}
                        onTopicClick={handleTweetsTopicClick}
                        loading={tweetsTrendingLoading}
                      />
                    ) : (
                      <div className="text-center text-gray-500 py-8">
                        <TrendingUp className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                        <h3 className="text-lg font-medium mb-2">No Twitter trending data available for {week.label}</h3>
                        <p className="text-sm">Try selecting a different week or check your connection</p>
                      </div>
                    )}
                    </TabsContent>
                    ))}
                  </>
                )}
              </Tabs>
            </div>
          )}

          {/* Trending Topics Section - Only for Podcasts */}
          {table === 'podcasts' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">Podcast Weekly Trending Topics by MyAlgorithm V.0.1</h3>
                {(podcastsTrendingLoading || podcastsWeeksLoading) && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
                {podcastsTrendingError && <span className="text-red-500 text-sm ml-2">API Error</span>}
                {podcastsWeeksLoading && <span className="text-blue-600 text-sm ml-2">Detecting available weeks...</span>}
              </div>
              
              <Tabs value={selectedWeek} onValueChange={setSelectedWeek} className="w-full">
                {podcastsWeeksLoading ? (
                  <div className="text-center py-12">
                    <div className="inline-flex items-center gap-3">
                      <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                      <div className="text-left">
                        <p className="text-gray-700 font-medium">Setting up week analysis...</p>
                        <p className="text-gray-500 text-sm">Detecting which weeks have trending data</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <TabsList className={`grid w-full mb-6 ${podcastsAvailableWeeks.length === 3 ? 'grid-cols-3' : podcastsAvailableWeeks.length === 2 ? 'grid-cols-2' : 'grid-cols-4'}`}>
                      {podcastsAvailableWeeks.map((week) => (
                        <TabsTrigger key={week.value} value={week.value} className="text-xs px-2">
                          {week.label}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                    
                    {podcastsAvailableWeeks.map((week) => (
                  <TabsContent key={week.value} value={week.value} className="mt-4">
                    {podcastsTrendingLoading ? (
                      <div className="text-center py-8">
                        <div className="inline-flex items-center gap-2">
                          <Loader2 className="w-6 h-6 animate-spin text-primary" />
                          <p className="text-gray-600">Loading trending topics for {week.label}...</p>
                        </div>
                      </div>
                    ) : podcastsTrendingError ? (
                      <div className="text-center text-amber-600 py-8">
                        <TrendingUp className="w-12 h-12 mx-auto mb-4 text-amber-400" />
                        <h3 className="text-lg font-medium mb-2">Loading Failed for {week.label}</h3>
                        <p className="text-sm text-gray-600 mb-4">The trending analysis timed out or failed to load. Please try again.</p>
                        <Button 
                          onClick={() => refetchPodcastsTrending()}
                          className="bg-green-600 hover:bg-green-700 text-white"
                          disabled={podcastsTrendingLoading}
                        >
                          {podcastsTrendingLoading ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin mr-2" />
                              Retrying...
                            </>
                          ) : (
                            'Try Again'
                          )}
                        </Button>
                      </div>
                    ) : (podcastsTrendingData?.topics && Array.isArray(podcastsTrendingData.topics) && podcastsTrendingData.topics.length > 0) ? (
                      <PodcastWeightedTopics
                        topics={podcastsTrendingData.topics}
                        onTopicClick={handlePodcastsTopicClick}
                        loading={podcastsTrendingLoading}
                      />
                    ) : (
                      <div className="text-center text-gray-500 py-8">
                        <TrendingUp className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                        <h3 className="text-lg font-medium mb-2">No podcast data available for {week.label}</h3>
                        <p className="text-sm">No podcast episodes found for this week period</p>
                      </div>
                      )}
                    </TabsContent>
                    ))}
                  </>
                )}
              </Tabs>
            </div>
          )}

          {/* Trending Topics Section - Only for LinkedIn */}
          {table === 'linkedin' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">LinkedIn Trending Topics by MyAlgorithm V.0.1</h3>
                {linkedInTrendingLoading && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
                {linkedInTrendingError && <span className="text-red-500 text-sm ml-2">Error loading</span>}
              </div>
              
              {linkedInTrendingLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="flex gap-4">
                      <div className="w-20 h-8 bg-gray-200 rounded animate-pulse"></div>
                      <div className="flex-1 h-8 bg-gray-200 rounded animate-pulse"></div>
                    </div>
                  ))}
                </div>
              ) : linkedInTrendingData?.topics && Array.isArray(linkedInTrendingData.topics) && linkedInTrendingData.topics.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse table-fixed">
                    <tbody>
                      {/* Display topics in 6 rows of 5 each (30 total) */}
                      {Array.from({ length: 6 }).map((_, rowIndex) => (
                        <tr key={rowIndex} className="border-b border-gray-100 hover:bg-gray-50 last:border-b-0">
                          {Array.from({ length: 5 }).map((_, colIndex) => {
                            const topicIndex = rowIndex * 5 + colIndex;
                            const topic = linkedInTrendingData.topics[topicIndex];
                            return (
                              <td key={topicIndex} className="py-3 px-3 text-sm w-1/5 border-r border-gray-100 last:border-r-0">
                                {topic ? (
                                  <div className="p-2 rounded transition-colors">
                                    <div className="flex items-center gap-2 mb-2">
                                      <span className="font-medium text-gray-900">
                                        {topicIndex + 1}
                                      </span>
                                      {topic.related_videos && Array.isArray(topic.related_videos) && topic.related_videos.length > 0 && (
                                        <Users className="h-3 w-3 text-gray-600" />
                                      )}
                                    </div>
                                    <div 
                                      className={`text-sm text-gray-600 line-clamp-4 mb-2 ${
                                        topic.related_videos && Array.isArray(topic.related_videos) && topic.related_videos.length > 0 
                                          ? 'cursor-pointer hover:text-gray-800' 
                                          : ''
                                      }`}
                                      onClick={() => {
                                        if (topic.related_videos && Array.isArray(topic.related_videos) && topic.related_videos.length > 0) {
                                          handleLinkedInTopicClick(topic, topicIndex);
                                        }
                                      }}
                                      title={topic.related_videos && Array.isArray(topic.related_videos) && topic.related_videos.length > 0 
                                        ? `View ${topic.related_videos.length} related post(s)` 
                                        : undefined}
                                    >
                                      {topic.top_keywords && Array.isArray(topic.top_keywords) ? (
                                        topic.top_keywords.join(', ')
                                      ) : topic.keywords && Array.isArray(topic.keywords) ? (
                                        topic.keywords.map((keywordObj: any) => keywordObj.word).join(', ')
                                      ) : (
                                        <span className="text-gray-400">No keywords</span>
                                      )}
                                    </div>
                                    <div className="flex justify-center">
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                          const keywords = topic.top_keywords && Array.isArray(topic.top_keywords) 
                                            ? topic.top_keywords.join(', ')
                                            : topic.keywords && Array.isArray(topic.keywords) 
                                              ? topic.keywords.map((keywordObj: any) => keywordObj.word).join(', ')
                                              : '';
                                          if (keywords) {
                                            window.location.href = `/ask?q=${encodeURIComponent(keywords)}`;
                                          }
                                        }}
                                        className="text-xs px-2 py-1"
                                      >
                                        <Bot className="w-3 h-3 mr-1" />
                                        Ask MyBot
                                      </Button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-gray-400 text-sm">-</div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center text-gray-500 py-8">
                  <TrendingUp className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium mb-2">No LinkedIn trending data available</h3>
                  <p className="text-sm">Try again later or check your connection</p>
                </div>
              )}
            </div>
          )}

          {/* Trending Topics Section - Only for TikTok Transcriptions */}
          {table === 'tiktok-transcriptions' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">TikTok Trending Topics by MyAlgorithm V.0.1</h3>
                {tikTokTrendingLoading && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
                {tikTokTrendingError && <span className="text-red-500 text-sm ml-2">Error loading: {tikTokTrendingError?.message}</span>}
              </div>
              
              
              {tikTokTrendingLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="flex gap-4">
                      <div className="w-20 h-8 bg-gray-200 rounded animate-pulse"></div>
                      <div className="flex-1 h-8 bg-gray-200 rounded animate-pulse"></div>
                    </div>
                  ))}
                </div>
              ) : tikTokTrendingData?.topics && Array.isArray(tikTokTrendingData.topics) && tikTokTrendingData.topics.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse table-fixed">
                    <tbody>
                      {/* Display topics in 6 rows of 5 each (30 total) */}
                      {Array.from({ length: 6 }).map((_, rowIndex) => (
                        <tr key={rowIndex} className="border-b border-gray-100 hover:bg-gray-50 last:border-b-0">
                          {Array.from({ length: 5 }).map((_, colIndex) => {
                            const topicIndex = rowIndex * 5 + colIndex;
                            const topic = tikTokTrendingData.topics[topicIndex];
                            return (
                              <td key={topicIndex} className="py-3 px-3 text-sm w-1/5 border-r border-gray-100 last:border-r-0">
                                {topic ? (
                                  <div className="p-2 rounded transition-colors">
                                    <div className="flex items-center gap-2 mb-2">
                                      <span className="font-medium text-gray-900">
                                        {topicIndex + 1}
                                      </span>
                                      {topic.related_videos && Array.isArray(topic.related_videos) && topic.related_videos.length > 0 && (
                                        <Video className="h-3 w-3 text-gray-600" />
                                      )}
                                    </div>
                                    <div 
                                      className={`text-sm text-gray-600 line-clamp-4 mb-2 ${
                                        topic.related_videos && Array.isArray(topic.related_videos) && topic.related_videos.length > 0 
                                          ? 'cursor-pointer hover:text-gray-800' 
                                          : ''
                                      }`}
                                      onClick={() => {
                                        if (topic.related_videos && Array.isArray(topic.related_videos) && topic.related_videos.length > 0) {
                                          handleTikTokTopicClick(topic, topicIndex);
                                        }
                                      }}
                                      title={topic.related_videos && Array.isArray(topic.related_videos) && topic.related_videos.length > 0 
                                        ? `View ${topic.related_videos.length} related video(s)` 
                                        : undefined}
                                    >
                                      {topic.top_keywords && Array.isArray(topic.top_keywords) ? (
                                        topic.top_keywords.join(', ')
                                      ) : topic.keywords && Array.isArray(topic.keywords) ? (
                                        topic.keywords.map((keywordObj: any) => keywordObj.word).join(', ')
                                      ) : (
                                        <span className="text-gray-400">No keywords</span>
                                      )}
                                    </div>
                                    <div className="flex justify-center">
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                          const keywords = topic.top_keywords && Array.isArray(topic.top_keywords) 
                                            ? topic.top_keywords.join(', ')
                                            : topic.keywords && Array.isArray(topic.keywords) 
                                              ? topic.keywords.map((keywordObj: any) => keywordObj.word).join(', ')
                                              : '';
                                          if (keywords) {
                                            window.location.href = `/ask?q=${encodeURIComponent(keywords)}`;
                                          }
                                        }}
                                        className="text-xs px-2 py-1"
                                      >
                                        <Bot className="w-3 h-3 mr-1" />
                                        Ask MyBot
                                      </Button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-gray-400 text-sm">-</div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center text-gray-500 py-8">
                  <TrendingUp className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium mb-2">No TikTok trending data available</h3>
                  <p className="text-sm">Try again later or check your connection</p>
                </div>
              )}
            </div>
          )}




          {/* Data Table - Hide for YouTube Videos, Twitter, Podcasts, and TikTok pages */}
          {table !== 'youtube-transcriptions' && table !== 'tweets' && table !== 'podcasts' && table !== 'tiktok-transcriptions' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              {/* Records Navigator - Only for YouTube Queue */}
              {table === 'youtube-queue' && (
                <div className="flex items-center justify-between p-6 bg-gray-50 border-b">
                  <p className="text-gray-600">
                    {data?.total ? data.total.toLocaleString() : '0'} records
                  </p>
                  {Math.ceil((data?.total || 0) / limit) > 1 && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(page - 1)}
                        disabled={page <= 1}
                      >
                        ←
                      </Button>
                      <span className="text-sm text-gray-600">
                        Page {page} of {Math.ceil((data?.total || 0) / limit)}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(page + 1)}
                        disabled={page >= Math.ceil((data?.total || 0) / limit)}
                      >
                        →
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Records Navigator - Only for LinkedIn */}
              {table === 'linkedin' && (
                <div className="flex items-center justify-between p-6 bg-gray-50 border-b">
                  <p className="text-gray-600">
                    {data?.total ? data.total.toLocaleString() : '0'} records
                  </p>
                  {Math.ceil((data?.total || 0) / limit) > 1 && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(page - 1)}
                        disabled={page <= 1}
                      >
                        ←
                      </Button>
                      <span className="text-sm text-gray-600">
                        Page {page} of {Math.ceil((data?.total || 0) / limit)}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage(page + 1)}
                        disabled={page >= Math.ceil((data?.total || 0) / limit)}
                      >
                        →
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {error ? (
                <div className="p-6 text-center text-red-600">
                  Error loading data: {(error as Error).message}
                </div>
              ) : (
                <DataTable
                  table={table}
                  data={table === 'linkedin' 
                    ? (data?.data || []).filter((item: any) => 
                        item.text_content && 
                        item.text_content.trim() !== '' && 
                        item.text_content !== '-'
                      )
                    : (data?.data || [])
                  }
                  loading={isLoading}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  onSort={handleSort}
                  sortBy={sortBy}
                  sortOrder={sortOrder}
                  selectedRows={selectedRows}
                  onSelectRows={setSelectedRows}
                  searchTerm={search}
                  onAskMyBot={table === 'youtube-transcriptions' ? handleAskMyBot : undefined}
                  onViewTranscription={table === 'youtube-transcriptions' ? handleViewTranscription : undefined}
                />
              )}
            </div>
          )}

          {/* Search Results for YouTube Videos page */}
          {table === 'youtube-transcriptions' && search && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <Search className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">Search Results for "{search}"</h3>
              </div>
              
              {isLoading ? (
                <div className="text-center py-8">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
                  <p className="text-gray-600">Searching videos...</p>
                </div>
              ) : data?.data && data.data.length > 0 ? (
                <div className="space-y-4">
                  <p className="text-sm text-gray-600 mb-4">
                    Found {data.total} video{data.total !== 1 ? 's' : ''} matching your search
                  </p>
                  {data.data.map((video: any, index: number) => {
                    const videoId = video.videoid;
                    const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg` : '';
                    
                    return (
                      <div key={index} className="border rounded-lg p-4 hover:bg-gray-50">
                        <div className="flex items-start gap-4">
                          {/* Thumbnail */}
                          <div className="flex-shrink-0">
                            {thumbnailUrl ? (
                              <img 
                                src={thumbnailUrl} 
                                alt="YouTube Video Thumbnail" 
                                className="w-32 h-24 object-cover rounded"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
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
                            <h4 className="font-medium text-gray-900 mb-2">
                              Video {video.videoid}
                            </h4>
                            
                            {/* Summary */}
                            {video.summary ? (
                              <div className="text-sm text-gray-700 mb-3 whitespace-pre-wrap">
                                {video.summary.length > 300 ? video.summary.substring(0, 300) + '...' : video.summary}
                              </div>
                            ) : video.transcription ? (
                              <div className="text-sm text-gray-700 mb-3">
                                {video.transcription.substring(0, 300)}...
                              </div>
                            ) : (
                              <div className="text-sm text-gray-500 mb-3 italic">
                                No summary available
                              </div>
                            )}
                            
                            {/* Action Links */}
                            <div className="flex gap-4 flex-wrap">
                              {video.url && (
                                <a
                                  href={video.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-sm text-primary hover:text-primary/80 underline"
                                >
                                  Watch on YouTube
                                  <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                  </svg>
                                </a>
                              )}
                              <button
                                onClick={() => handleViewTranscription(video)}
                                className="inline-flex items-center gap-1 text-sm text-primary hover:text-primary/80 underline"
                              >
                                <FileText className="h-3 w-3" />
                                Read Transcription
                              </button>
                              <button
                                onClick={() => handleAskMyBot(video)}
                                className="inline-flex items-center gap-1 text-sm text-green-600 hover:text-green-700 underline"
                              >
                                <Bot className="h-3 w-3" />
                                Ask MyBot
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Search className="w-12 w-12 mx-auto mb-4 text-gray-300" />
                  <p>No videos found matching "{search}"</p>
                </div>
              )}
            </div>
          )}

          {/* Search Results for Twitter page */}
          {table === 'tweets' && search && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <Search className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">Search Results for "{search}"</h3>
              </div>
              
              {isLoading ? (
                <div className="text-center py-8">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
                  <p className="text-gray-600">Searching tweets...</p>
                </div>
              ) : data?.data && data.data.length > 0 ? (
                <div className="space-y-4">
                  <p className="text-sm text-gray-600 mb-4">
                    Found {data.total} tweet{data.total !== 1 ? 's' : ''} matching your search
                  </p>
                  {data.data.map((tweet: any, index: number) => (
                    <div key={index} className="border rounded-lg p-4 hover:bg-gray-50">
                      <div className="flex items-start gap-4">
                        {/* Twitter Avatar Placeholder */}
                        <div className="flex-shrink-0">
                          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                            <MessageSquare className="h-6 w-6 text-blue-600" />
                          </div>
                        </div>
                        
                        {/* Tweet Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="font-medium text-gray-900">
                              {tweet.author_name || 'Unknown User'}
                            </h4>
                            {tweet.author_username && (
                              <span className="text-sm text-gray-500">
                                @{tweet.author_username}
                              </span>
                            )}
                            {tweet.created_at && (
                              <span className="text-sm text-gray-500">
                                • {new Date(tweet.created_at).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                          
                          {/* Tweet Text */}
                          {tweet.full_text && (
                            <div className="text-sm text-gray-700 mb-3 whitespace-pre-wrap">
                              {tweet.full_text.length > 280 ? tweet.full_text.substring(0, 280) + '...' : tweet.full_text}
                            </div>
                          )}
                          
                          {/* Action Links */}
                          <div className="flex gap-4 flex-wrap">
                            {tweet.url && (
                              <a
                                href={tweet.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-sm text-primary hover:text-primary/80 underline"
                              >
                                View on Twitter
                                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                </svg>
                              </a>
                            )}
                            <button
                              onClick={() => {
                                // Create a search query and redirect to ask page
                                const searchTerms = search.split(' ').slice(0, 3).join(' ');
                                window.location.href = `/ask?q=${encodeURIComponent(`Analyze this tweet: ${tweet.full_text?.substring(0, 200) || search}`)}`;
                              }}
                              className="inline-flex items-center gap-1 text-sm text-green-600 hover:text-green-700 underline"
                            >
                              <Bot className="h-3 w-3" />
                              Ask MyBot
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Search className="w-12 w-12 mx-auto mb-4 text-gray-300" />
                  <p>No tweets found matching "{search}"</p>
                </div>
              )}
            </div>
          )}

          {/* Search Results for Podcasts page */}
          {table === 'podcasts' && search && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <Search className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">Search Results for "{search}"</h3>
              </div>
              
              {isLoading ? (
                <div className="text-center py-8">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
                  <p className="text-gray-600">Searching podcasts...</p>
                </div>
              ) : data?.data && data.data.length > 0 ? (
                <div className="space-y-4">
                  <p className="text-sm text-gray-600 mb-4">
                    Found {data.total} podcast episode{data.total !== 1 ? 's' : ''} matching your search
                  </p>
                  {data.data.map((episode: any, index: number) => (
                    <div key={index} className="border rounded-lg p-4 hover:bg-gray-50">
                      <div className="flex items-start gap-4">
                        {/* Podcast Avatar Placeholder */}
                        <div className="flex-shrink-0">
                          <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                            <Headphones className="h-6 w-6 text-purple-600" />
                          </div>
                        </div>
                        
                        {/* Podcast Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="font-medium text-gray-900">
                              {episode.episode_title || 'Untitled Episode'}
                            </h4>
                          </div>
                          
                          {/* Podcast Details */}
                          {episode.feed_author && (
                            <p className="text-sm text-gray-600 mb-2">
                              by {episode.feed_author} • {episode.feed_title || 'Unknown Show'}
                            </p>
                          )}
                          
                          {/* Episode Description/Summary */}
                          {(episode.episode_summary || episode.episode_description) && (
                            <div className="text-sm text-gray-700 mb-3">
                              {episode.episode_summary && episode.episode_summary.trim() !== '' ? (
                                <div>
                                  <div className="font-medium text-xs text-gray-500 mb-1">Episode Summary:</div>
                                  {episode.episode_summary.length > 300 
                                    ? episode.episode_summary.substring(0, 300) + '...' 
                                    : episode.episode_summary}
                                </div>
                              ) : episode.episode_description && episode.episode_description.trim() !== '' ? (
                                <div>
                                  <div className="font-medium text-xs text-gray-500 mb-1">Episode Description:</div>
                                  {episode.episode_description.length > 300 
                                    ? episode.episode_description.substring(0, 300) + '...' 
                                    : episode.episode_description}
                                </div>
                              ) : null}
                            </div>
                          )}
                          
                          {/* Action Links */}
                          <div className="flex gap-4 flex-wrap">
                            {episode.episode_link && (
                              <a
                                href={episode.episode_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-sm text-primary hover:text-primary/80 underline"
                              >
                                Listen to Episode
                                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                </svg>
                              </a>
                            )}
                            {episode.feed_link && (
                              <a
                                href={episode.feed_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-800 underline"
                              >
                                View Show
                                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                </svg>
                              </a>
                            )}
                            <button
                              onClick={() => {
                                // Create a search query and redirect to ask page
                                const episodeInfo = `${episode.episode_title || search} by ${episode.feed_author || 'Unknown'}`;
                                window.location.href = `/ask?q=${encodeURIComponent(`Analyze this podcast episode: ${episodeInfo}`)}`;
                              }}
                              className="inline-flex items-center gap-1 text-sm text-green-600 hover:text-green-700 underline"
                            >
                              <Bot className="h-3 w-3" />
                              Ask MyBot
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Search className="w-12 w-12 mx-auto mb-4 text-gray-300" />
                  <p>No podcast episodes found matching "{search}"</p>
                </div>
              )}
            </div>
          )}

          {/* Search Results for TikTok page */}
          {table === 'tiktok-transcriptions' && search && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <Search className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">Search Results for "{search}"</h3>
              </div>
              
              {isLoading ? (
                <div className="text-center py-8">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
                  <p className="text-gray-600">Searching TikTok videos...</p>
                </div>
              ) : data?.data && data.data.length > 0 ? (
                <div className="space-y-4">
                  <p className="text-sm text-gray-600 mb-4">
                    Found {data.total} TikTok video{data.total !== 1 ? 's' : ''} matching your search
                  </p>
                  {data.data.map((video: any, index: number) => (
                    <div key={index} className="border rounded-lg p-4 hover:bg-gray-50">
                      <div className="flex items-start gap-4">
                        {/* TikTok Avatar Placeholder */}
                        <div className="flex-shrink-0">
                          <div className="w-12 h-12 bg-pink-100 rounded-full flex items-center justify-center">
                            <Video className="h-6 w-6 text-pink-600" />
                          </div>
                        </div>
                        
                        {/* TikTok Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="font-medium text-gray-900">
                              {video.title || 'TikTok Video'}
                            </h4>
                          </div>
                          
                          {/* Video Description */}
                          {video.description && (
                            <p className="text-sm text-gray-600 mb-2">
                              {video.description.length > 100 ? video.description.substring(0, 100) + '...' : video.description}
                            </p>
                          )}
                          
                          {/* Video Transcription */}
                          {video.transcription && (
                            <div className="text-sm text-gray-700 mb-3">
                              <span className="font-medium text-gray-900">Transcription:</span><br />
                              {video.transcription.length > 300 
                                ? video.transcription.substring(0, 300) + '...' 
                                : video.transcription}
                            </div>
                          )}
                          
                          {/* Action Links */}
                          <div className="flex gap-4 flex-wrap">
                            {video.videourl && (
                              <a
                                href={video.videourl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-sm text-primary hover:text-primary/80 underline"
                              >
                                Watch on TikTok
                                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                </svg>
                              </a>
                            )}
                            <button
                              onClick={() => {
                                // Create a search query and redirect to ask page
                                const videoInfo = `${video.title || search}: ${video.description || ''}`;
                                window.location.href = `/ask?q=${encodeURIComponent(`Analyze this TikTok video: ${videoInfo}`)}`;
                              }}
                              className="inline-flex items-center gap-1 text-sm text-green-600 hover:text-green-700 underline"
                            >
                              <Bot className="h-3 w-3" />
                              Ask MyBot
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Search className="w-12 w-12 mx-auto mb-4 text-gray-300" />
                  <p>No TikTok videos found matching "{search}"</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Record Modal */}
      <RecordModal
        table={table}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingRecord(null);
        }}
        record={editingRecord}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: [config.endpoint] });
          setIsModalOpen(false);
          setEditingRecord(null);
        }}
      />

      {/* YouTube Video Modal */}
      {table === "youtube-queue" && (
        <YoutubeVideoModal
          isOpen={isYoutubeModalOpen}
          onClose={() => setIsYoutubeModalOpen(false)}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: [config.endpoint] });
          }}
        />
      )}

      {/* Ask MyBot Modal */}
      <AskMyBotModal
        isOpen={isAskMyBotModalOpen}
        onClose={() => {
          setIsAskMyBotModalOpen(false);
          setSelectedTranscription(null);
        }}
        initialMessage={selectedTranscription ? `Consider video transcription:\n\n${selectedTranscription.transcription}` : undefined}
      />

      {/* Transcription Modal */}
      <TranscriptionModal
        isOpen={isTranscriptionModalOpen}
        onClose={() => {
          setIsTranscriptionModalOpen(false);
          setSelectedTranscription(null);
        }}
        transcription={selectedTranscription}
      />

      {/* Trending Terms Modal */}
      <TrendingTermsModal
        isOpen={isTrendingModalOpen}
        onClose={() => {
          setIsTrendingModalOpen(false);
          setSelectedTrendingTerm("");
        }}
        trendingTerm={selectedTrendingTerm}
        onAskMyBot={handleAskMyBot}
      />

      {/* Topic Related Videos Modal */}
      {selectedTopic && (
        <div className={`fixed inset-0 z-50 ${isTopicVideosModalOpen ? 'block' : 'hidden'}`}>
          <div className="fixed inset-0 bg-black/50" onClick={() => setIsTopicVideosModalOpen(false)} />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-4xl -translate-x-1/2 -translate-y-1/2 bg-white rounded-lg shadow-lg max-h-[80vh] overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b">
              <h3 className="text-lg font-semibold">
                Topic: {(() => {
                  // Get keywords from the selected topic
                  const keywords = selectedTopic.top_keywords || selectedTopic.keywords;
                  if (keywords && Array.isArray(keywords) && keywords.length > 0) {
                    // Handle both array of strings and array of objects with word property
                    const keywordList = keywords.map((k: any) => typeof k === 'string' ? k : (k.word || k)).slice(0, 5);
                    return keywordList.join(', ');
                  }
                  return `Topic ${selectedTopic.topic_id || 'N/A'}`;
                })()}
              </h3>
              <div className="flex items-center gap-3">
                <Button 
                  onClick={() => {
                    // Get the highest frequency keyword (first one)
                    const keywords = selectedTopic.top_keywords || selectedTopic.keywords;
                    let mainKeyword = '';
                    if (keywords && Array.isArray(keywords) && keywords.length > 0) {
                      const keywordList = keywords.map((k: any) => typeof k === 'string' ? k : (k.word || k));
                      mainKeyword = keywordList[0];
                    } else {
                      mainKeyword = `Topic ${selectedTopic.topic_id || 'N/A'}`;
                    }
                    
                    // Create search query and redirect to ask page
                    window.location.href = `/ask?q=${encodeURIComponent(mainKeyword)}`;
                  }}
                  size="sm"
                  className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white"
                >
                  <Bot className="h-4 w-4" />
                  Ask MyBot
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setIsTopicVideosModalOpen(false);
                    setActiveTopicTab('askbot'); // Reset to trends tab when closing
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
                    activeTopicTab === 'askbot'
                      ? 'border-b-2 border-blue-600 text-blue-600 bg-blue-50'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                  onClick={() => setActiveTopicTab('askbot')}
                >
                  <Bot className="h-4 w-4 inline-block mr-2" />
                  Trends
                </button>
                <button
                  className={`px-6 py-3 font-medium transition-colors ${
                    activeTopicTab === 'videos'
                      ? 'border-b-2 border-blue-600 text-blue-600 bg-blue-50'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                  onClick={() => setActiveTopicTab('videos')}
                >
                  <Video className="h-4 w-4 inline-block mr-2" />
                  Related Videos ({selectedTopic.related_videos?.length || 0})
                </button>
              </div>
            </div>
            
            <div className="p-6 max-h-[60vh] overflow-y-auto">
              {/* Videos Tab */}
              {activeTopicTab === 'videos' && (
                selectedTopic.related_videos && Array.isArray(selectedTopic.related_videos) && selectedTopic.related_videos.length > 0 ? (
                <div className="space-y-4">
                  {selectedTopic.related_videos.map((video: any, index: number) => {
                    const videoId = video.video_id;
                    const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg` : '';
                    
                    return (
                      <div key={index} className="border rounded-lg p-4 hover:bg-gray-50">
                        <div className="flex items-start gap-4">
                          {/* Thumbnail */}
                          <div className="flex-shrink-0">
                            {thumbnailUrl ? (
                              <img 
                                src={thumbnailUrl} 
                                alt="YouTube Video Thumbnail" 
                                className="w-32 h-24 object-cover rounded"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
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
                            <h4 className="font-medium text-gray-900 mb-2">
                              {video.title || `Video ${video.video_id}`}
                            </h4>
                            
                            {/* Summary */}
                            {video.summary ? (
                              <div className="text-sm text-gray-700 mb-3 whitespace-pre-wrap">
                                {video.summary.length > 300 ? video.summary.substring(0, 300) + '...' : video.summary}
                              </div>
                            ) : (
                              <div className="text-sm text-gray-500 mb-3 italic">
                                No summary available for video {video.video_id}
                              </div>
                            )}
                            
                            {/* Video Details */}
                            <div className="space-y-1 mb-3">
                              {video.probability && (
                                <p className="text-xs text-gray-500">
                                  Relevance: {(video.probability * 100).toFixed(1)}%
                                </p>
                              )}
                            </div>
                            
                            {/* Action Links */}
                            <div className="flex gap-4 flex-wrap">
                              {video.url && (
                                <a
                                  href={video.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-sm text-primary hover:text-primary/80 underline"
                                >
                                  Watch on YouTube
                                  <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                  </svg>
                                </a>
                              )}
                              <button
                                onClick={async () => {
                                  try {
                                    // Fetch transcription from the same API that works on main page
                                    const response = await fetch(`/api/youtube-transcriptions/${encodeURIComponent(video.video_id)}`);
                                    if (response.ok) {
                                      const transcriptionData = await response.json();
                                      handleViewTranscription(transcriptionData);
                                    } else {
                                      // Video ID not found in database, show message
                                      toast({
                                        title: "Transcription Not Available",
                                        description: `No transcription found for video ${video.video_id}`,
                                        variant: "destructive"
                                      });
                                    }
                                  } catch (error) {
                                    toast({
                                      title: "Error",
                                      description: "Failed to load transcription",
                                      variant: "destructive"
                                    });
                                  }
                                }}
                                className="inline-flex items-center gap-1 text-sm text-primary hover:text-primary/80 underline"
                              >
                                <FileText className="h-3 w-3" />
                                Read the Transcription
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Video className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <p>No related videos found for this topic</p>
                  </div>
                )
              )}
              
              {/* Trends Tab - Always render to preload, control visibility */}
              <div className={activeTopicTab === 'askbot' ? '' : 'hidden'}>
                <AskMyBotWithTranscriptions 
                  selectedTopic={selectedTopic}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tweets Topic Modal */}
      <TweetsTopicModal
        isOpen={isTweetsTopicModalOpen}
        onClose={() => {
          setIsTweetsTopicModalOpen(false);
          setSelectedTweetsTopic(null);
          setSelectedTopicIndex(-1);
        }}
        topic={selectedTweetsTopic}
        topicIndex={selectedTopicIndex}
      />

      {/* Podcasts Topic Modal - YouTube Style */}
      {selectedPodcastsTopic && (
        <div className={`fixed inset-0 z-50 ${isPodcastsTopicModalOpen ? 'block' : 'hidden'}`}>
          <div className="fixed inset-0 bg-black/50" onClick={() => setIsPodcastsTopicModalOpen(false)} />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-4xl -translate-x-1/2 -translate-y-1/2 bg-white rounded-lg shadow-lg max-h-[80vh] overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b">
              <h3 className="text-lg font-semibold">
                Topic: {(() => {
                  // Get keywords from the selected topic
                  const keywords = selectedPodcastsTopic.top_keywords || selectedPodcastsTopic.keywords;
                  if (keywords && Array.isArray(keywords) && keywords.length > 0) {
                    // Handle both array of strings and array of objects with word property
                    const keywordList = keywords.map((k: any) => typeof k === 'string' ? k : (k.word || k)).slice(0, 5);
                    return keywordList.join(', ');
                  }
                  return `Topic ${selectedPodcastsTopic.topic_id || 'N/A'}`;
                })()}
              </h3>
              <div className="flex items-center gap-3">
                <Button 
                  onClick={() => {
                    // Get the highest frequency keyword (first one)
                    const keywords = selectedPodcastsTopic.top_keywords || selectedPodcastsTopic.keywords;
                    let mainKeyword = '';
                    if (keywords && Array.isArray(keywords) && keywords.length > 0) {
                      const keywordList = keywords.map((k: any) => typeof k === 'string' ? k : (k.word || k));
                      mainKeyword = keywordList[0];
                    } else {
                      mainKeyword = `Topic ${selectedPodcastsTopic.topic_id || 'N/A'}`;
                    }
                    
                    // Create search query and redirect to ask page
                    window.location.href = `/ask?q=${encodeURIComponent(mainKeyword)}`;
                  }}
                  size="sm"
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white"
                >
                  <Bot className="h-4 w-4" />
                  Ask MyBot
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setIsPodcastsTopicModalOpen(false);
                    setActiveTopicTab('askbot'); // Reset to trends tab when closing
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
                    activeTopicTab === 'askbot'
                      ? 'border-b-2 border-blue-600 text-blue-600 bg-blue-50'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                  onClick={() => setActiveTopicTab('askbot')}
                >
                  <Bot className="h-4 w-4 inline-block mr-2" />
                  Trends
                </button>
                <button
                  className={`px-6 py-3 font-medium transition-colors ${
                    activeTopicTab === 'videos'
                      ? 'border-b-2 border-blue-600 text-blue-600 bg-blue-50'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                  onClick={() => setActiveTopicTab('videos')}
                >
                  <Headphones className="h-4 w-4 inline-block mr-2" />
                  Related Episodes ({selectedPodcastsTopic.related_videos?.length || 0})
                </button>
              </div>
            </div>
            
            <div className="p-6 max-h-[60vh] overflow-y-auto">
              {/* Episodes Tab */}
              {activeTopicTab === 'videos' && (
                selectedPodcastsTopic.related_videos && Array.isArray(selectedPodcastsTopic.related_videos) && selectedPodcastsTopic.related_videos.length > 0 ? (
                <div className="space-y-4">
                  {selectedPodcastsTopic.related_videos.map((episode: any, index: number) => {
                    // Use the episode data that should already be in the episode object from the trending API
                    const episodeGuid = episode.video_id;
                    
                    return (
                      <PodcastEpisodeCard 
                        key={index} 
                        episode={episode} 
                        episodeGuid={episodeGuid}
                      />
                    );
                  })}
                </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Headphones className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <p>No related episodes found for this topic</p>
                  </div>
                )
              )}
              
              {/* Trends Tab - Always render to preload, control visibility */}
              <div className={activeTopicTab === 'askbot' ? '' : 'hidden'}>
                <AskMyBotWithPodcasts 
                  selectedTopic={selectedPodcastsTopic}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LinkedIn Topic Modal */}
      <LinkedInTopicModal
        isOpen={isLinkedInTopicModalOpen}
        onClose={() => {
          setIsLinkedInTopicModalOpen(false);
          setSelectedLinkedInTopic(null);
          setSelectedTopicIndex(-1);
        }}
        topic={selectedLinkedInTopic}
        topicIndex={selectedTopicIndex}
      />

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
