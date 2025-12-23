import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, TrendingUp, ExternalLink, Hash, X, Settings, MessageCircle, Bot } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface TrendingTerm {
  term: string;
  count: number;
  posts?: any[];
  episodes?: any[];
  tweets?: any[];
  transcriptions?: any[];
  tiktokTranscriptions?: any[];
}

interface TrendingTermsData {
  linkedin: TrendingTerm[];
  podcasts: TrendingTerm[];
  tweets: TrendingTerm[];
  transcriptions: TrendingTerm[];
  tiktokTranscriptions: TrendingTerm[];
}

export default function TrendingTerms() {
  const [selectedTerm, setSelectedTerm] = useState<{ term: string; items: any[]; type: string } | null>(null);
  const [, setLocation] = useLocation();

  // Function to highlight search terms in text
  const highlightTerm = (text: string, term: string) => {
    if (!text || !term) return text;
    
    const regex = new RegExp(`(${term})`, 'gi');
    const parts = text.split(regex);
    
    return parts.map((part, index) => 
      regex.test(part) ? (
        <span key={index} className="font-bold bg-yellow-200 px-1 rounded">
          {part}
        </span>
      ) : part
    );
  };

  // Get excluded words from localStorage
  const getExcludedWords = () => {
    const saved = localStorage.getItem('trending-excluded-words');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (error) {
        return [];
      }
    }
    return [];
  };

  const excludedWords = getExcludedWords();

  const { data: trendingData, isLoading, error } = useQuery<TrendingTermsData>({
    queryKey: ['/api/trending-terms', excludedWords],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (excludedWords.length > 0) {
        params.append('excludedWords', JSON.stringify(excludedWords));
      }
      
      const url = `/api/trending-terms${params.toString() ? '?' + params.toString() : ''}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error('Failed to fetch trending terms');
      }
      return response.json();
    },
    refetchInterval: 5 * 60 * 1000, // Refresh every 5 minutes
    retry: 3,
    retryDelay: 1000,
  });

  const handleTermClick = (term: string, items: any[], type: string) => {
    setSelectedTerm({ term, items, type });
  };

  const handleExcludeTerm = (termToExclude: string, event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent card click
    
    const currentExcluded = getExcludedWords();
    if (!currentExcluded.includes(termToExclude.toLowerCase())) {
      const newExcluded = [...currentExcluded, termToExclude.toLowerCase()];
      localStorage.setItem('trending-excluded-words', JSON.stringify(newExcluded));
      
      // Refresh the trending data to reflect the exclusion
      window.location.reload();
    }
  };

  const handleAskMyBot = (term: string) => {
    // Store the search term and prefill message for AskPage
    sessionStorage.setItem('askMyBotSearchTerm', term);
    sessionStorage.setItem('askMyBotPrefill', `What insights can you provide about these search results for "${term}"? What patterns do you see? Summarize the key themes...`);
    
    // Navigate to AskPage
    setLocation('/ask');
  };

  const renderTermCard = (term: TrendingTerm, type: string, icon: React.ReactNode, color: string) => {
    const items = term.posts || term.episodes || term.tweets || term.transcriptions || term.tiktokTranscriptions || [];
    
    return (
      <Card 
        key={term.term} 
        className="cursor-pointer hover:shadow-md transition-shadow"
        onClick={() => handleTermClick(term.term, items, type)}
      >
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {icon}
              <span className="font-medium text-sm">{term.term}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={(e) => {
                  e.stopPropagation();
                  handleAskMyBot(term.term);
                }}
                title="Ask MyBot about this term"
              >
                <Bot className="w-3 h-3 mr-1" />
                Ask MyBot
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 hover:bg-red-100 hover:text-red-600"
                onClick={(e) => handleExcludeTerm(term.term, e)}
                title="Exclude this term"
              >
                <X className="w-3 h-3" />
              </Button>
              <Badge variant="secondary" className={`${color} text-white`}>
                {term.count}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  const renderPostPreview = (item: any, type: string) => {
    switch (type) {
      case 'linkedin':
        return (
          <div key={item.post_urn} className="border rounded-lg p-3 mb-2">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{highlightTerm(item.author_name || "", selectedTerm?.term || "")}</p>
                  <p className="text-xs text-gray-400">
                    {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'No date'}
                  </p>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {highlightTerm(item.text_content?.substring(0, 150) + "...", selectedTerm?.term || "")}
                </p>
                {item.post_url && (
                  <a 
                    href={item.post_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-blue-500 hover:text-blue-700 text-xs mt-2 inline-flex items-center gap-1"
                  >
                    View Post <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <Badge className="bg-blue-100 text-blue-800">LinkedIn</Badge>
            </div>
          </div>
        );
      
      case 'podcasts':
        return (
          <div key={item.episode_guid} className="border rounded-lg p-3 mb-2">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{highlightTerm(item.episode_title || "", selectedTerm?.term || "")}</p>
                  <p className="text-xs text-gray-400">
                    {item.episode_date_published ? new Date(item.episode_date_published).toLocaleDateString() : 'No date'}
                  </p>
                </div>
                <p className="text-xs text-gray-600">{highlightTerm(item.feed_title || "", selectedTerm?.term || "")}</p>
                <p className="text-xs text-gray-500 mt-1">
                  {highlightTerm(item.episode_summary?.substring(0, 150) + "...", selectedTerm?.term || "")}
                </p>
              </div>
              <Badge className="bg-green-100 text-green-800">Podcast</Badge>
            </div>
          </div>
        );
      
      case 'tweets':
        return (
          <div key={item.id} className="border rounded-lg p-3 mb-2">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">@{highlightTerm(item.author_name || "", selectedTerm?.term || "")}</p>
                  <p className="text-xs text-gray-400">
                    {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'No date'}
                  </p>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {highlightTerm(item.full_text?.substring(0, 150) + "...", selectedTerm?.term || "")}
                </p>
              </div>
              <Badge className="bg-cyan-100 text-cyan-800">Twitter</Badge>
            </div>
          </div>
        );
      
      case 'transcriptions':
        return (
          <div key={item.videoid} className="border rounded-lg p-3 mb-2">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">Video: {item.videoid}</p>
                  <p className="text-xs text-gray-400">
                    {item.created_time ? new Date(item.created_time).toLocaleDateString() : 'No date'}
                  </p>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {highlightTerm(item.transcription?.substring(0, 150) + "...", selectedTerm?.term || "")}
                </p>
                {item.url && (
                  <a 
                    href={item.url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-red-500 hover:text-red-700 text-xs mt-2 inline-flex items-center gap-1"
                  >
                    Watch Video <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <Badge className="bg-red-100 text-red-800">YouTube</Badge>
            </div>
          </div>
        );
      
      case 'tiktokTranscriptions':
        return (
          <div key={item.videourl} className="border rounded-lg p-3 mb-2">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{highlightTerm(item.title || 'Untitled', selectedTerm?.term || "")}</p>
                  <p className="text-xs text-gray-400">
                    {item.created_time ? new Date(item.created_time).toLocaleDateString() : 'No date'}
                  </p>
                </div>
                {item.description && (
                  <p className="text-xs text-gray-600 mt-1">
                    {highlightTerm(item.description?.substring(0, 100) + "...", selectedTerm?.term || "")}
                  </p>
                )}
                <p className="text-xs text-gray-500 mt-1">
                  {highlightTerm(item.transcription?.substring(0, 150) + "...", selectedTerm?.term || "")}
                </p>
                {item.videourl && (
                  <a 
                    href={item.videourl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-purple-500 hover:text-purple-700 text-xs mt-2 inline-flex items-center gap-1"
                  >
                    Watch TikTok <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <Badge className="bg-purple-100 text-purple-800">TikTok</Badge>
            </div>
          </div>
        );
      
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span>Analyzing trending terms...</span>
        </div>
      </div>
    );
  }

  if (error) {
    console.error('Trending terms error:', error);
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-red-500 mb-2">Failed to load trending terms</p>
          <p className="text-sm text-gray-500 mb-4">
            {error instanceof Error ? error.message : 'Unknown error occurred'}
          </p>
          <Button onClick={() => window.location.reload()}>Retry</Button>
        </div>
      </div>
    );
  }

  if (!trendingData) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-500">No trending data available</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h2 className="text-2xl font-semibold text-gray-900">Trends By Social Media Type</h2>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              onClick={() => setLocation('/trending-settings')}
              variant="outline"
              className="flex items-center gap-2"
            >
              <Settings className="w-4 h-4" />
              Trending Filters
            </Button>
          </div>
        </div>
        <p className="text-gray-500 text-sm mt-1">
          Discover the most popular terms and topics across your social media content. 
          Click on any term to see the associated posts. Click on X to add term to ignore list.
        </p>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        <div className="p-6">
          <Tabs defaultValue="linkedin" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="linkedin" className="flex items-center gap-2">
            LinkedIn ({trendingData.linkedin.length})
          </TabsTrigger>
          <TabsTrigger value="podcasts" className="flex items-center gap-2">
            Podcasts ({trendingData.podcasts.length})
          </TabsTrigger>
          <TabsTrigger value="tweets" className="flex items-center gap-2">
            Tweets ({trendingData.tweets.length})
          </TabsTrigger>
          <TabsTrigger value="transcriptions" className="flex items-center gap-2">
            YouTube Transcriptions ({trendingData.transcriptions.length})
          </TabsTrigger>
          <TabsTrigger value="tiktokTranscriptions" className="flex items-center gap-2">
            TikTok ({(trendingData.tiktokTranscriptions || []).length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="linkedin" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {trendingData.linkedin.map((term) => 
              renderTermCard(term, 'linkedin', <Hash className="w-4 h-4 text-blue-600" />, 'bg-blue-500')
            )}
          </div>
        </TabsContent>

        <TabsContent value="podcasts" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {trendingData.podcasts.map((term) => 
              renderTermCard(term, 'podcasts', <Hash className="w-4 h-4 text-green-600" />, 'bg-green-500')
            )}
          </div>
        </TabsContent>

        <TabsContent value="tweets" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {trendingData.tweets.map((term) => 
              renderTermCard(term, 'tweets', <Hash className="w-4 h-4 text-cyan-600" />, 'bg-cyan-500')
            )}
          </div>
        </TabsContent>

        <TabsContent value="transcriptions" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {trendingData.transcriptions.map((term) => 
              renderTermCard(term, 'transcriptions', <Hash className="w-4 h-4 text-red-600" />, 'bg-red-500')
            )}
          </div>
        </TabsContent>

        <TabsContent value="tiktokTranscriptions" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(trendingData.tiktokTranscriptions || []).map((term) => 
              renderTermCard(term, 'tiktokTranscriptions', <Hash className="w-4 h-4 text-purple-600" />, 'bg-purple-500')
            )}
          </div>
        </TabsContent>
          </Tabs>
        </div>
      </div>
      {/* Term Details Modal */}
      {selectedTerm && (
        <Dialog open={!!selectedTerm} onOpenChange={() => setSelectedTerm(null)}>
          <DialogContent className="max-w-2xl max-h-[80vh]">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Hash className="w-5 h-5" />
                  "{selectedTerm.term}" - {selectedTerm.items.length} occurrences
                </div>
                <Button
                  onClick={() => handleAskMyBot(selectedTerm.term)}
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white"
                  size="sm"
                >
                  <Bot className="w-4 h-4" />
                  Ask MyBot
                </Button>
              </DialogTitle>
            </DialogHeader>
            
            <ScrollArea className="max-h-[60vh]">
              <div className="space-y-3">
                {selectedTerm.items.map((item) => 
                  renderPostPreview(item, selectedTerm.type)
                )}
              </div>
            </ScrollArea>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}