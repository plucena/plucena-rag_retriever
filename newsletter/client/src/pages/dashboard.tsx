import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bot, User, Send, Search, X, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

type Message = {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

export default function Dashboard() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [placeholderText, setPlaceholderText] = useState("Ask me anything...");

  // Highlight search terms in text
  const highlightSearchTerm = (text: string, searchTerm: string) => {
    if (!searchTerm || !text) return text;
    
    const regex = new RegExp(`(${searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);
    
    return parts.map((part, index) => {
      if (regex.test(part)) {
        return <mark key={index} className="bg-yellow-200 px-1 rounded">{part}</mark>;
      }
      return part;
    });
  };

  // Search results query
  const { data: searchResults, isLoading: searchLoading, error: searchError } = useQuery({
    queryKey: ['/api/search', searchTerm],
    queryFn: async () => {
      if (!searchTerm) return null;
      const params = new URLSearchParams({ query: searchTerm });
      const response = await fetch(`/api/search?${params}`);
      if (!response.ok) throw new Error('Failed to search');
      return response.json();
    },
    enabled: !!searchTerm && showSearchResults,
    staleTime: 30000,
  });

  // Check for sessionStorage and prefill message
  useEffect(() => {
    const prefilledMessage = sessionStorage.getItem('askMyBotPrefill');
    const storedVideoUrl = sessionStorage.getItem('askMyBotVideoUrl');
    const storedSearchTerm = sessionStorage.getItem('askMyBotSearchTerm');
    
    if (prefilledMessage) {
      setPlaceholderText(prefilledMessage);
      sessionStorage.removeItem('askMyBotPrefill');
    }
    
    if (storedVideoUrl) {
      setVideoUrl(storedVideoUrl);
      sessionStorage.removeItem('askMyBotVideoUrl');
    }

    if (storedSearchTerm) {
      setSearchTerm(storedSearchTerm);
      setShowSearchResults(true);
      sessionStorage.removeItem('askMyBotSearchTerm');
    }
  }, []);

  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      const conversationHistory = messages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      // Include search results as context if available
      let contextualMessage = message;
      if (searchResults && searchTerm) {
        const context = {
          searchTerm,
          linkedin: searchResults.linkedin || [],
          podcasts: searchResults.podcasts || [],
          tweets: searchResults.tweets || [],
          transcriptions: searchResults.transcriptions || [],
          tiktokTranscriptions: searchResults.tiktokTranscriptions || []
        };
        
        contextualMessage = `Context: I have search results for "${searchTerm}" with ${context.linkedin.length} LinkedIn posts, ${context.podcasts.length} podcast episodes, ${context.tweets.length} tweets, ${context.transcriptions.length} YouTube transcriptions, and ${context.tiktokTranscriptions.length} TikTok transcriptions. Here are the documents:

LINKEDIN POSTS:
${context.linkedin.map((post: any, i: number) => `${i+1}. Author: ${post.author_name}\nContent: ${post.post_text}\nLikes: ${post.like_count}\n`).join('\n')}

PODCAST EPISODES:
${context.podcasts.map((episode: any, i: number) => `${i+1}. Title: ${episode.episode_title}\nSummary: ${episode.episode_summary}\n`).join('\n')}

TWEETS:
${context.tweets.map((tweet: any, i: number) => `${i+1}. Content: ${tweet.full_text}\n`).join('\n')}

YOUTUBE TRANSCRIPTIONS:
${context.transcriptions.map((transcript: any, i: number) => `${i+1}. Content: ${transcript.transcription}\n`).join('\n')}

TIKTOK TRANSCRIPTIONS:
${context.tiktokTranscriptions.map((tiktok: any, i: number) => `${i+1}. Title: ${tiktok.title}\nContent: ${tiktok.transcription}\n`).join('\n')}

User Question: ${message}`;
      }

      if (videoUrl) {
        contextualMessage = `Video Context: ${videoUrl}\n\n${contextualMessage}`;
      }

      const response = await apiRequest("POST", "/api/gemini/chat", {
        message: contextualMessage,
        conversationHistory
      });

      const data = await response.json();
      return data;
    },
    onSuccess: (data) => {
      setMessages(prev => [
        ...prev,
        {
          role: "assistant",
          content: data.content || data.text || "No response content received",
          timestamp: new Date()
        }
      ]);
    },
    onError: (error: any) => {
      setMessages(prev => [
        ...prev,
        {
          role: "assistant",
          content: "Sorry, I encountered an error while processing your request. Please try again.",
          timestamp: new Date()
        }
      ]);
    }
  });

  const handleSendMessage = () => {
    if (!inputMessage.trim() || chatMutation.isPending) return;

    const userMessage: Message = {
      role: "user",
      content: inputMessage.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    chatMutation.mutate(inputMessage.trim());
    setInputMessage("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="flex flex-col h-screen">
      <div className="border-b bg-background px-6 py-4">
        <div className="flex items-center gap-3">
          <Bot className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">What do you want to talk about?</h1>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Main Content Area */}
        <div className={`${showSearchResults ? "w-2/3" : "w-full"} flex flex-col`}>
          {/* Search Section */}
          <div className="border-b bg-background px-6 py-4">
            <div className="w-[90%]">
              {!showSearchResults && (
                <p className="text-sm text-muted-foreground mb-4">Start by selecting a topic.</p>
              )}
              
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Enter search term..."
                    className="pl-10 pr-8"
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        setShowSearchResults(true);
                      }
                    }}
                  />
                  {searchTerm && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setSearchTerm("");
                        setShowSearchResults(false);
                      }}
                      className="absolute right-2 top-1 h-6 w-6 p-0"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <Button
                  onClick={() => setShowSearchResults(true)}
                  disabled={!searchTerm.trim()}
                  className="px-4"
                >
                  <Search className="h-4 w-4 mr-2" />
                  Search
                </Button>
              </div>

              {searchTerm && (
                <div className="mt-4 p-4 bg-muted rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Bot className="h-4 w-4" />
                    <span className="font-medium">{searchTerm}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    Ask any question. My answer will be based on the {searchResults ? 
                      `${(searchResults.linkedin?.length || 0) + (searchResults.podcasts?.length || 0) + (searchResults.tweets?.length || 0) + (searchResults.transcriptions?.length || 0) + (searchResults.tiktokTranscriptions?.length || 0)}` 
                      : '...'} documents in the right sidebar:
                  </p>
                  <Textarea
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder="What insights can you provide about these search results? What patterns do you see? Summarize the key themes..."
                    className="min-h-[80px]"
                  />
                  <Button
                    onClick={handleSendMessage}
                    disabled={!inputMessage.trim() || chatMutation.isPending}
                    className="mt-2"
                  >
                    {chatMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Bot className="h-4 w-4 mr-2" />
                    )}
                    Ask MyBot
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* AI Chat Section */}
          <ScrollArea className="flex-1 p-6">
            <div className={`${showSearchResults ? "w-full" : "max-w-4xl mx-auto"} space-y-6`}>
              {/* Chat Messages */}
              {messages.length === 0 && !showSearchResults ? (
                <div className="text-center text-muted-foreground py-12">
                  <Bot className="mx-auto h-12 w-12 mb-4 opacity-50" />
                  <p className="text-lg mb-2">Welcome to MyBot!</p>
                  <p>Search for topics to get started, or ask me anything.</p>
                </div>
              ) : (
                messages.map((message, index) => (
                  <div key={index} className={`flex gap-4 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div className={`flex gap-3 max-w-[80%] ${message.role === "user" ? "flex-row-reverse" : ""}`}>
                      <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 bg-muted">
                        {message.role === "user" ? (
                          <User className="w-4 h-4" />
                        ) : (
                          <Bot className="w-4 h-4" />
                        )}
                      </div>
                      <Card
                        className={`${
                          message.role === "user"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted/50"
                        }`}
                      >
                        <CardContent className="p-4">
                          <div className="prose prose-sm max-w-none dark:prose-invert">
                            <p className="whitespace-pre-wrap mb-0">{message.content}</p>
                          </div>
                          <div className="mt-2 text-xs opacity-70">
                            {message.timestamp.toLocaleTimeString()}
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                ))
              )}
              
              {chatMutation.isPending && (
                <div className="flex gap-4 justify-start">
                  <div className="flex gap-3 max-w-[80%]">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 bg-muted">
                      <Bot className="w-4 h-4" />
                    </div>
                    <Card className="bg-muted/50">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span className="text-sm text-muted-foreground">
                            Thinking...
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </div>

        {/* Search Results Section - Right Sidebar */}
        {showSearchResults && searchTerm && (
          <div className="w-1/3 border-l flex flex-col bg-white">
            <ScrollArea className="flex-1 p-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">
                    Search Results for "{searchTerm}" ({searchResults ? 
                      `${(searchResults.linkedin?.length || 0) + (searchResults.podcasts?.length || 0) + (searchResults.tweets?.length || 0) + (searchResults.transcriptions?.length || 0) + (searchResults.tiktokTranscriptions?.length || 0)} results`
                      : 'Loading...'})
                  </h3>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowSearchResults(false)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {searchLoading && (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span className="ml-2">Searching...</span>
                  </div>
                )}

                {searchError && (
                  <div className="text-red-500 text-sm py-4">
                    Error loading search results. Please try again.
                  </div>
                )}

                {searchResults && (
                  <div className="space-y-6">
                    {/* LinkedIn Posts */}
                    {searchResults.linkedin && searchResults.linkedin.length > 0 && (
                      <div>
                        <h4 className="font-medium mb-3 flex items-center gap-2">
                          LinkedIn Posts ({searchResults.linkedin.length})
                        </h4>
                        <div className="space-y-3">
                          {searchResults.linkedin.slice(0, 10).map((post: any, i: number) => (
                            <Card key={i} className="p-3">
                              <div className="text-sm">
                                <div className="font-medium text-xs text-muted-foreground mb-1">
                                  {post.author_name} • {post.like_count} likes
                                </div>
                                <p className="text-xs line-clamp-3">
                                  {post.post_text}
                                </p>
                              </div>
                            </Card>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Podcast Episodes */}
                    {searchResults.podcasts && searchResults.podcasts.length > 0 && (
                      <div>
                        <h4 className="font-medium mb-3">
                          Podcast Episodes ({searchResults.podcasts.length})
                        </h4>
                        <div className="space-y-3">
                          {searchResults.podcasts.slice(0, 10).map((episode: any, i: number) => (
                            <Card key={i} className="p-3">
                              <div className="text-sm">
                                <div className="font-medium text-xs mb-1">
                                  {episode.episode_title}
                                </div>
                                <p className="text-xs text-muted-foreground line-clamp-2">
                                  {episode.episode_summary}
                                </p>
                              </div>
                            </Card>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Tweets */}
                    {searchResults.tweets && searchResults.tweets.length > 0 && (
                      <div>
                        <h4 className="font-medium mb-3">
                          Tweets ({searchResults.tweets.length})
                        </h4>
                        <div className="space-y-3">
                          {searchResults.tweets.slice(0, 10).map((tweet: any, i: number) => (
                            <Card key={i} className="p-3">
                              <div className="text-sm">
                                <div className="font-medium text-xs text-muted-foreground mb-1">
                                  @{tweet.user_screen_name}
                                </div>
                                <p className="text-xs line-clamp-3">
                                  {tweet.full_text}
                                </p>
                              </div>
                            </Card>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* YouTube Transcriptions */}
                    {searchResults.transcriptions && searchResults.transcriptions.length > 0 && (
                      <div>
                        <div className="space-y-4">
                          {searchResults.transcriptions.slice(0, 10).map((transcript: any, i: number) => (
                            <Card key={i} className="p-4">
                              <div className="space-y-3">
                                {/* Video ID and URL */}
                                <div className="flex items-center justify-between">
                                  <div className="text-xs font-mono text-gray-500">
                                    ID: {highlightSearchTerm(transcript.videoid || 'N/A', searchTerm)}
                                  </div>
                                  {transcript.url && (
                                    <a
                                      href={transcript.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-xs text-blue-600 hover:text-blue-800 underline"
                                    >
                                      View Source
                                    </a>
                                  )}
                                </div>
                                
                                {/* Summary */}
                                {transcript.summary && (
                                  <div className="bg-blue-50 p-3 rounded-lg">
                                    <div className="text-xs font-medium text-blue-800 mb-1">Summary</div>
                                    <div className="text-sm text-blue-900">
                                      {highlightSearchTerm(transcript.summary, searchTerm)}
                                    </div>
                                  </div>
                                )}
                                
                                {/* Full Transcription */}
                                {transcript.transcription && (
                                  <div>
                                    <div className="text-xs font-medium text-gray-700 mb-2">Full Content</div>
                                    <div className="text-sm leading-relaxed max-h-96 overflow-y-auto bg-gray-50 p-3 rounded">
                                      {highlightSearchTerm(transcript.transcription, searchTerm)}
                                    </div>
                                  </div>
                                )}
                                
                                {/* Media Type and Date */}
                                <div className="flex items-center justify-between text-xs text-gray-500">
                                  {transcript.media_type && (
                                    <Badge variant="outline" className="text-xs">
                                      {transcript.media_type}
                                    </Badge>
                                  )}
                                  {transcript.created_time && (
                                    <span>
                                      {new Date(transcript.created_time).toLocaleDateString()}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </Card>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* TikTok Transcriptions */}
                    {searchResults.tiktokTranscriptions && searchResults.tiktokTranscriptions.length > 0 && (
                      <div>
                        <h4 className="font-medium mb-3">
                          TikTok Transcriptions ({searchResults.tiktokTranscriptions.length})
                        </h4>
                        <div className="space-y-3">
                          {searchResults.tiktokTranscriptions.slice(0, 5).map((tiktok: any, i: number) => (
                            <Card key={i} className="p-3">
                              <div className="text-sm">
                                <div className="font-medium text-xs mb-1">
                                  {tiktok.title}
                                </div>
                                <p className="text-xs line-clamp-3">
                                  {tiktok.transcription}
                                </p>
                              </div>
                            </Card>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        )}
      </div>
    </div>
  );
}