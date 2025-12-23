import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AlertCircle, FileText, Clock, Tag, Lightbulb, MessageSquare, Calendar } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface NewsItem {
  social_media_name: string;
  week_year: string;
  keywords: string[];
  article: string;
  header: string;
  sourcelist: Array<{
    video_id?: string;
    title?: string;
    url?: string;
  }> | string | null;
  formattedHeadline?: string;
  formattedDescription?: string;
  formattedArticle?: string;
}

export default function TrendsReports() {
  const [selectedWeek, setSelectedWeek] = useState<string>("");
  const [transcriptionModal, setTranscriptionModal] = useState<{open: boolean, videoId: string, title: string}>({open: false, videoId: "", title: ""});
  const [summaryModal, setSummaryModal] = useState<{open: boolean, videoId: string, title: string}>({open: false, videoId: "", title: ""});
  const [sourcesModal, setSourcesModal] = useState<{open: boolean, sources: NewsItem['sourcelist'], title: string, sourceType: string}>({open: false, sources: [], title: "", sourceType: ""});
  const [mediaTypes, setMediaTypes] = useState<Record<string, string>>({});
  const [formattedRAGContent, setFormattedRAGContent] = useState<string>("");
  const [isFormattingRAG, setIsFormattingRAG] = useState(false);

  // Fetch news data organized by weeks (formatted with Gemini)
  // Data is static per week, so cache aggressively
  const { data: newsByWeeks, isLoading, error } = useQuery({
    queryKey: ['/api/news/by-weeks-formatted'],
    queryFn: async () => {
      const response = await fetch('/api/news/by-weeks-formatted');
      if (!response.ok) throw new Error('Failed to fetch news data');
      return response.json() as Promise<{ [weekYear: string]: NewsItem[] }>;
    },
    staleTime: Infinity, // Data never goes stale (it's static)
    gcTime: 1000 * 60 * 60 * 24, // Keep in cache for 24 hours
  });

  // Get sorted weeks for tab display
  const sortedWeeks = newsByWeeks ? Object.keys(newsByWeeks).sort((a, b) => {
    // Sort by week number descending (newest first)
    const [weekA, yearA] = a.split('-').map(Number);
    const [weekB, yearB] = b.split('-').map(Number);
    if (yearA !== yearB) return yearB - yearA;
    return weekB - weekA;
  }) : [];

  // Set default selected week to the first (newest) week
  if (!selectedWeek && sortedWeeks.length > 0) {
    setSelectedWeek(sortedWeeks[0]);
  }

  const formatWeekDisplay = (weekYear: string) => {
    const [week, year] = weekYear.split('-');
    return `Week ${week}, ${year}`;
  };

  const formatNewsletterDate = (weekYear: string) => {
    const [week, year] = weekYear.split('-');
    // Calculate approximate date for the week
    const date = new Date(parseInt(year), 0, (parseInt(week) - 1) * 7 + 1);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  };


  // Fetch transcription data (all sources are in youtube_transcriptions_alt table)
  const { data: transcriptionData, isLoading: transcriptionLoading } = useQuery({
    queryKey: ['/api/youtube-transcriptions', transcriptionModal.videoId],
    queryFn: async () => {
      const response = await fetch(`/api/youtube-transcriptions/${encodeURIComponent(transcriptionModal.videoId)}`);
      if (!response.ok) throw new Error('Failed to fetch transcription');
      return response.json();
    },
    enabled: transcriptionModal.open && !!transcriptionModal.videoId
  });

  // Fetch summary data (all sources are in youtube_transcriptions_alt table)
  const { data: summaryData, isLoading: summaryLoading } = useQuery({
    queryKey: ['/api/youtube-transcriptions', summaryModal.videoId, 'summary'],
    queryFn: async () => {
      const response = await fetch(`/api/youtube-transcriptions/${encodeURIComponent(summaryModal.videoId)}`);
      if (!response.ok) throw new Error('Failed to fetch summary');
      return response.json();
    },
    enabled: summaryModal.open && !!summaryModal.videoId
  });

  const handleViewTranscription = (videoId: string, title: string) => {
    setTranscriptionModal({open: true, videoId, title});
  };

  const handleViewSummary = (videoId: string, title: string) => {
    setSummaryModal({open: true, videoId, title});
  };

  const getSourceType = (url: string, videoId?: string, modalTitle?: string) => {
    // PRIORITY 1: Use database media_type if available
    if (videoId && mediaTypes[videoId]) {
      const mediaType = mediaTypes[videoId];
      // Map database values to display values
      if (mediaType === 'Tweets' || mediaType === 'Twitter') return 'Twitter';
      if (mediaType === 'tiktok' || mediaType === 'TikTok') return 'TikTok';
      if (mediaType === 'LinkedIn') return 'LinkedIn';
      if (mediaType === 'Podcast') return 'Podcast';
      if (mediaType === 'YouTube') return 'YouTube';
      // Return the media type as-is if it doesn't match known patterns
      return mediaType;
    }
    
    // PRIORITY 2: URL detection as fallback
    if (url) {
      const urlLower = url.toLowerCase();
      if (urlLower.includes('tiktok.com')) return 'TikTok';
      if (urlLower.includes('youtube.com') || urlLower.includes('youtu.be')) return 'YouTube';
      if (urlLower.includes('twitter.com') || urlLower.includes('x.com')) return 'Twitter';
      if (urlLower.includes('linkedin.com')) return 'LinkedIn';
      if (urlLower.includes('anchor.fm') || urlLower.includes('spotify.com') || urlLower.includes('apple.com/podcast') || urlLower.includes('podcast')) return 'Podcast';
    }
    
    // PRIORITY 3: Modal title as final fallback
    if (modalTitle) {
      const titleLower = modalTitle.toLowerCase();
      if (titleLower.includes('twitter') || titleLower.includes('tweet')) return 'Twitter';
      if (titleLower.includes('tiktok')) return 'TikTok';
      if (titleLower.includes('linkedin')) return 'LinkedIn';
      if (titleLower.includes('podcast')) return 'Podcast';
      if (titleLower.includes('youtube')) return 'YouTube';
    }
    
    return 'Source';
  };

  const handleViewAllSources = async (sources: NewsItem['sourcelist'], title: string) => {
    setSourcesModal({open: true, sources, title, sourceType: ''});
    
    // Fetch media types for video IDs (only if sources is an array)
    if (Array.isArray(sources)) {
      const videoIds = sources.map(source => source.video_id).filter(Boolean);
      if (videoIds.length > 0) {
        try {
          const response = await fetch('/api/youtube-transcriptions/media-types', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ videoIds }),
          });
          if (response.ok) {
            const fetchedMediaTypes = await response.json();
            setMediaTypes(fetchedMediaTypes);
          }
        } catch (error) {
          console.error('Error fetching media types:', error);
        }
      }
    }
  };

  const renderNewsItem = (newsItem: NewsItem, index: number) => {
    const keywords = Array.isArray(newsItem.keywords) ? newsItem.keywords : [];
    
    // Handle sourcelist - can be array, string, or null
    let sourcelist: NewsItem['sourcelist'] = [];
    if (Array.isArray(newsItem.sourcelist)) {
      sourcelist = newsItem.sourcelist;
    } else if (typeof newsItem.sourcelist === 'string' && newsItem.sourcelist.trim()) {
      // If it's a non-empty string, we have source data - show RAG button
      // Create a placeholder object to indicate sources exist
      sourcelist = [{ title: 'View Sources', url: '' }];
    }
    
    // Check if we have actual source data (string or array with items)
    const hasSourceData = (typeof newsItem.sourcelist === 'string' && newsItem.sourcelist.trim().length > 0) || 
                          (Array.isArray(newsItem.sourcelist) && newsItem.sourcelist.length > 0);

    // Use Gemini-formatted content if available, otherwise fallback to original
    const headline = newsItem.formattedHeadline || newsItem.header?.split(/Description:/i)[0]?.trim() || `Trending Topic #${index + 1}`;
    const description = newsItem.formattedDescription || newsItem.header?.split(/Description:/i)[1]?.trim() || '';
    const articleContent = newsItem.formattedArticle || newsItem.article?.replace(/\*/g, '') || '';

    return (
      <article id={`article-${index + 1}`} key={`${newsItem.week_year}-${index}`} className="mb-16 pb-12 border-b border-gray-200 last:border-b-0 scroll-mt-6">
        {/* Article Number and Title */}
        <div className="mb-6">
          <div className="flex items-start gap-4 mb-4">
            <div className="bg-blue-600 text-white font-bold text-lg px-4 py-2 rounded-lg shrink-0">
              {String(index + 1).padStart(2, '0')}
            </div>
            <div className="flex-1">
              {/* Source Badge and RAG Button */}
              <div className="mb-3 flex items-center gap-3">
                {newsItem.social_media_name && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                    {newsItem.social_media_name}
                  </span>
                )}
                {hasSourceData && (
                  <Button
                    size="sm"
                    variant="default"
                    onClick={async () => {
                      // If sourcelist is a string, format it with Gemini before showing
                      if (typeof newsItem.sourcelist === 'string') {
                        setSourcesModal({open: true, sources: [{title: '', url: ''}], title: headline, sourceType: 'text'});
                        setIsFormattingRAG(true);
                        setFormattedRAGContent('');
                        
                        try {
                          const response = await fetch('/api/format-rag-sources', {
                            method: 'POST',
                            headers: {
                              'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({ rawText: newsItem.sourcelist }),
                          });
                          
                          if (!response.ok) throw new Error('Failed to format RAG sources');
                          
                          const data = await response.json();
                          setFormattedRAGContent(data.formattedText);
                        } catch (error) {
                          console.error('Error formatting RAG sources:', error);
                          setFormattedRAGContent(newsItem.sourcelist);
                        } finally {
                          setIsFormattingRAG(false);
                        }
                      } else {
                        handleViewAllSources(sourcelist, headline);
                      }
                    }}
                    className="text-sm h-8 px-4 font-medium bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white"
                  >
                    RAG
                  </Button>
                )}
              </div>
              <h2 className="text-3xl font-bold text-gray-900 leading-tight">
                {headline}
              </h2>
              {description && (
                <p className="mt-3 text-lg text-gray-600">{description}</p>
              )}
            </div>
          </div>
        </div>

        {/* Article Content */}
        {articleContent && (
          <div className="mb-8 pl-20">
            <div className="prose prose-lg max-w-none space-y-4">
              {articleContent.split(/\n+/).map((paragraph, idx) => {
                if (!paragraph.trim()) return null;
                
                // Check if it's a bullet point
                const isBullet = /^[-•*]\s/.test(paragraph);
                const text = paragraph.replace(/^[-•*]\s+/, '');
                
                if (isBullet) {
                  return (
                    <div key={idx} className="flex gap-3">
                      <span className="text-blue-600 font-bold mt-1">•</span>
                      <p className="text-gray-700 leading-relaxed flex-1 text-lg">{text}</p>
                    </div>
                  );
                }
                
                return (
                  <p key={idx} className="text-gray-700 leading-relaxed text-lg">
                    {text}
                  </p>
                );
              })}
            </div>
          </div>
        )}

      </article>
    );
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Thinking</h1>
          <p className="text-gray-600">Retrieving saved trending analysis...</p>
        </div>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-3/4 mb-2" />
                <Skeleton className="h-4 w-1/2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto p-6">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Failed to load trends reports. Please try again later.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!newsByWeeks || Object.keys(newsByWeeks).length === 0) {
    return (
      <div className="container mx-auto p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Trends Reports</h1>
          <p className="text-gray-600">Saved trending analysis from different weeks</p>
        </div>
        <Card>
          <CardContent className="flex items-center justify-center py-12">
            <div className="text-center">
              <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No reports available</h3>
              <p className="text-gray-600">
                Save some trending topics first to see them here.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Trends Reports</h1>
        <p className="text-gray-600">
          Saved trending analysis organized by week ({Object.keys(newsByWeeks).length} weeks available)
        </p>
      </div>


      <Tabs value={selectedWeek} onValueChange={setSelectedWeek} className="w-full">
        <TabsList className="grid w-full grid-cols-auto gap-1 mb-6" style={{ gridTemplateColumns: `repeat(${Math.min(sortedWeeks.length, 4)}, 1fr)` }}>
          {sortedWeeks.slice(0, 4).map((week, index) => {
            const colors = [
              'bg-yellow-400 text-gray-900 data-[state=active]:bg-blue-600 data-[state=active]:text-white',
              'bg-yellow-400 text-gray-900 data-[state=active]:bg-purple-600 data-[state=active]:text-white',
              'bg-yellow-400 text-gray-900 data-[state=active]:bg-green-600 data-[state=active]:text-white',
              'bg-yellow-400 text-gray-900 data-[state=active]:bg-orange-600 data-[state=active]:text-white'
            ];
            return (
              <TabsTrigger key={week} value={week} className={`text-sm ${colors[index % colors.length]}`}>
                {formatWeekDisplay(week)}
              </TabsTrigger>
            );
          })}
          {sortedWeeks.length > 4 && (
            <select 
              value={selectedWeek}
              onChange={(e) => setSelectedWeek(e.target.value)}
              className="px-3 py-1 text-sm border rounded-md"
            >
              {sortedWeeks.slice(4).map((week) => (
                <option key={week} value={week}>
                  {formatWeekDisplay(week)}
                </option>
              ))}
            </select>
          )}
        </TabsList>

        {sortedWeeks.map((week) => (
          <TabsContent key={week} value={week}>
            {/* Newsletter Header */}
            <div className="bg-white border border-gray-200 rounded-lg mb-8">
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-8 rounded-t-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-3xl font-bold mb-2">Trends Weekly</h1>
                    <p className="text-blue-100 text-lg">Social Media Intelligence Report</p>
                  </div>
                  <div className="text-right">
                    <div className="bg-white/20 px-4 py-2 rounded-lg">
                      <div className="text-sm text-blue-100">Issue</div>
                      <div className="text-xl font-bold">{week}</div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Table of Contents */}
              {newsByWeeks[week].length > 0 && (
                <div className="p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">In This Issue</h3>
                  <div className="space-y-1">
                    {newsByWeeks[week]
                      .sort((a, b) => {
                        const aSourceCount = Array.isArray(a.sourcelist) ? a.sourcelist.length : 0;
                        const bSourceCount = Array.isArray(b.sourcelist) ? b.sourcelist.length : 0;
                        return bSourceCount - aSourceCount;
                      })
                      .map((newsItem, index) => {
                        // Use Gemini-formatted headline
                        const headline = newsItem.formattedHeadline || newsItem.header?.split(/Description:/i)[0]?.trim() || `Trending Topic #${index + 1}`;
                        
                        return (
                          <a 
                            key={index} 
                            href={`#article-${index + 1}`}
                            className="flex items-start gap-3 text-sm hover:bg-gray-50 -mx-2 px-2 py-2 rounded-lg transition-colors"
                            onClick={(e) => {
                              e.preventDefault();
                              document.getElementById(`article-${index + 1}`)?.scrollIntoView({ 
                                behavior: 'smooth',
                                block: 'start'
                              });
                            }}
                          >
                            <span className="bg-gray-100 text-gray-600 font-mono text-xs px-2 py-1 rounded shrink-0">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <span className="text-gray-800 font-medium line-clamp-2 hover:text-blue-600 transition-colors">
                              {headline}
                            </span>
                          </a>
                        );
                      })
                    }
                  </div>
                </div>
              )}
            </div>

            {/* Newsletter Content */}
            {newsByWeeks[week].length > 0 ? (
              <div className="bg-white border border-gray-200 rounded-lg p-8">
                {newsByWeeks[week]
                  .sort((a, b) => {
                    // Sort by number of sources (sourcelist length) in descending order
                    const aSourceCount = Array.isArray(a.sourcelist) ? a.sourcelist.length : 0;
                    const bSourceCount = Array.isArray(b.sourcelist) ? b.sourcelist.length : 0;
                    return bSourceCount - aSourceCount;
                  })
                  .map((newsItem, index) => renderNewsItem(newsItem, index))
                }
              </div>
            ) : (
              <Card>
                <CardContent className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Stories This Week</h3>
                    <p className="text-gray-600">
                      Check back later for trending analysis.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        ))}
      </Tabs>

      {/* Transcription Modal */}
      <Dialog open={transcriptionModal.open} onOpenChange={(open) => setTranscriptionModal(prev => ({...prev, open}))}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>
              {(() => {
                const title = transcriptionModal.title;
                // Remove "Video Transcription:", "YouTube Video", "YouTube", "Video" and numbers
                return title.replace(/^Video Transcription:\s*/g, '')
                           .replace(/\b(YouTube\s+Video|YouTube|Video)\b/g, '')
                           .replace(/\s+\d+\b/g, '')
                           .replace(/^\s+|\s+$/g, '') || 'Text Source';
              })()}
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="h-[60vh] w-full rounded-md border p-4">
            {transcriptionLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            ) : transcriptionData?.transcription ? (
              <div className="text-sm leading-relaxed whitespace-pre-wrap">
                {transcriptionData.transcription}
              </div>
            ) : (
              <div className="text-center text-gray-500 py-8">
                <MessageSquare className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                <p>No transcription available for this video.</p>
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* All Sources Modal */}
      <Dialog open={sourcesModal.open} onOpenChange={(open) => setSourcesModal(prev => ({...prev, open}))}>        <DialogContent className="max-w-5xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>All Sources: {sourcesModal.title}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="h-[75vh] w-full rounded-md border p-4">
            {/* Display formatted RAG content or thinking state */}
            {sourcesModal.sourceType === 'text' ? (
              <div className="prose prose-lg max-w-none">
                {isFormattingRAG ? (
                  <div className="flex flex-col items-center justify-center py-12">
                    <div className="animate-pulse text-purple-600 mb-4">
                      <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                      </svg>
                    </div>
                    <p className="text-lg text-gray-600 font-medium">Thinking...</p>
                    <p className="text-sm text-gray-500 mt-2">Formatting sources for better readability</p>
                  </div>
                ) : formattedRAGContent ? (
                  <div className="whitespace-pre-wrap leading-relaxed" 
                       dangerouslySetInnerHTML={{ 
                         __html: formattedRAGContent
                           .replace(/## (.*)/g, '<h2 class="text-xl font-bold mt-6 mb-3 text-gray-900">$1</h2>')
                           .replace(/### (.*)/g, '<h3 class="text-lg font-semibold mt-4 mb-2 text-gray-800">$1</h3>')
                           .replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-gray-900">$1</strong>')
                           .replace(/- (.*)/g, '<div class="flex gap-2 mb-1"><span class="text-blue-600">•</span><span>$1</span></div>')
                           .replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer" class="text-blue-600 hover:underline break-all">$1</a>')
                           .replace(/\n\n/g, '<br/><br/>')
                       }} 
                  />
                ) : (
                  <p className="text-gray-500">No source information available.</p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {Array.isArray(sourcesModal.sources) && sourcesModal.sources.map((source, sourceIndex) => (
                <div key={sourceIndex} className="relative p-3 text-sm bg-gray-50 rounded border hover:bg-gray-100 transition-colors">
                  <div className="flex items-start gap-3 mb-2">
                    {(() => {
                      const sourceType = getSourceType(source.url || '', source.video_id, sourcesModal.title);
                      return (
                        <Badge 
                          variant={sourceType === 'YouTube' ? 'default' : 
                                  sourceType === 'Twitter' ? 'secondary' : 
                                  sourceType === 'Podcast' ? 'outline' : 
                                  sourceType === 'LinkedIn' ? 'outline' :
                                  sourceType === 'TikTok' ? 'destructive' : 'secondary'}
                          className="text-xs font-medium"
                        >
                          {sourceType}
                        </Badge>
                      );
                    })()}
                  </div>
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    <div className="font-medium text-blue-600 mb-1 pr-16">
                      {(() => {
                        const title = source.title || `Source ${sourceIndex + 1}`;
                        // Remove YouTube/Video labels and IDs from titles
                        return title.replace(/\b(YouTube\s+Video|YouTube|Video)\b/g, '').replace(/\s+\d+\b/g, '').replace(/^\s+|\s+$/g, '') || `Source ${sourceIndex + 1}`;
                      })()}
                    </div>
                  </a>
                  {/* Show transcription and summary icons only for YouTube videos with video_id */}
                  {source.video_id && (
                    <div className="absolute top-3 right-3 flex gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs px-2 hover:bg-gray-200"
                        onClick={() => handleViewTranscription(source.video_id!, source.title || 'Video')}
                        title="View Transcription"
                      >
                        Text Source
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0 hover:bg-gray-200"
                        onClick={() => handleViewSummary(source.video_id!, source.title || 'Video')}
                        title="View Summary"
                      >
                        <Lightbulb className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
              </div>
            )}
            {(!sourcesModal.sources || (Array.isArray(sourcesModal.sources) && sourcesModal.sources.length === 0)) && (
              <div className="text-center text-gray-500 py-8">
                <FileText className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                <p>No sources available.</p>
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Summary Modal */}
      <Dialog open={summaryModal.open} onOpenChange={(open) => setSummaryModal(prev => ({...prev, open}))}>
        <DialogContent className="max-w-2xl max-h-[70vh]">
          <DialogHeader>
            <DialogTitle>Video Summary: {summaryModal.title}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="h-[50vh] w-full rounded-md border p-4">
            {summaryLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            ) : summaryData?.summary ? (
              <div className="text-sm leading-relaxed">
                {summaryData.summary}
              </div>
            ) : (
              <div className="text-center text-gray-500 py-8">
                <Lightbulb className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                <p>No summary available for this video.</p>
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}