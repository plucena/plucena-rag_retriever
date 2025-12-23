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

export default function AskPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [placeholderText, setPlaceholderText] = useState("Ask me anything...");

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

  // Check for sessionStorage, URL parameters, and prefill message
  useEffect(() => {
    // Check URL parameters first
    const urlParams = new URLSearchParams(window.location.search);
    const queryParam = urlParams.get('q');
    
    // Then check sessionStorage
    const prefilledMessage = sessionStorage.getItem('askMyBotPrefill');
    const storedVideoUrl = sessionStorage.getItem('askMyBotVideoUrl');
    const storedSearchTerm = sessionStorage.getItem('askMyBotSearchTerm');
    
    // URL parameter takes precedence for search terms
    if (queryParam) {
      setSearchTerm(queryParam);
      setShowSearchResults(true);
      setPlaceholderText(`Ask me about: ${queryParam}`);
    } else if (storedSearchTerm) {
      setSearchTerm(storedSearchTerm);
      setShowSearchResults(true);
      sessionStorage.removeItem('askMyBotSearchTerm');
    }
    
    if (prefilledMessage && !queryParam) {
      setPlaceholderText(prefilledMessage);
      sessionStorage.removeItem('askMyBotPrefill');
    }
    
    if (storedVideoUrl) {
      setVideoUrl(storedVideoUrl);
      sessionStorage.removeItem('askMyBotVideoUrl');
    }
  }, []);

  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      const conversationHistory = messages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      // Include search results as context if available (with size limits)
      let contextualMessage = message;
      if (searchResults && searchTerm) {
        const context = {
          searchTerm,
          linkedin: (searchResults.linkedin || []).slice(0, 5), // Limit to 5 items each
          podcasts: (searchResults.podcasts || []).slice(0, 5),
          tweets: (searchResults.tweets || []).slice(0, 5),
          transcriptions: (searchResults.transcriptions || []).slice(0, 3), // Transcriptions are longer
          tiktokTranscriptions: (searchResults.tiktokTranscriptions || []).slice(0, 3)
        };
        
        // Build context with truncated content
        let contextParts = [`Context: I have search results for "${searchTerm}". Here are the top results:`];
        
        if (context.linkedin.length > 0) {
          contextParts.push(`\nLINKEDIN POSTS (${context.linkedin.length} of ${searchResults.linkedin?.length || 0}):`);
          contextParts.push(context.linkedin.map((post: any, i: number) => 
            `${i+1}. Author: ${post.author_name}\nContent: ${(post.text_content || '').substring(0, 300)}${(post.text_content || '').length > 300 ? '...' : ''}\n`
          ).join('\n'));
        }
        
        if (context.podcasts.length > 0) {
          contextParts.push(`\nPODCAST EPISODES (${context.podcasts.length} of ${searchResults.podcasts?.length || 0}):`);
          contextParts.push(context.podcasts.map((episode: any, i: number) => 
            `${i+1}. Title: ${episode.episode_title}\nSummary: ${(episode.episode_summary || '').substring(0, 200)}${(episode.episode_summary || '').length > 200 ? '...' : ''}\n`
          ).join('\n'));
        }
        
        if (context.tweets.length > 0) {
          contextParts.push(`\nTWEETS (${context.tweets.length} of ${searchResults.tweets?.length || 0}):`);
          contextParts.push(context.tweets.map((tweet: any, i: number) => 
            `${i+1}. Content: ${(tweet.full_text || '').substring(0, 280)}\n`
          ).join('\n'));
        }
        
        contextParts.push(`\nUser Question: ${message}`);
        contextualMessage = contextParts.join('\n');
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
      console.error("Chat error:", error);
      
      // Check if it's an authentication error
      if (error.message && error.message.includes('401')) {
        setMessages(prev => [
          ...prev,
          {
            role: "assistant",
            content: "Your session has expired. Please refresh the page and log in again to continue using Ask MyBot.",
            timestamp: new Date()
          }
        ]);
      } else {
        setMessages(prev => [
          ...prev,
          {
            role: "assistant",
            content: `Error: ${error.message || 'Sorry, I encountered an error while processing your request. Please try again.'}`,
            timestamp: new Date()
          }
        ]);
      }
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
            <h1 className="text-2xl font-bold">Ask MyBot about...</h1>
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
                <>
                  <div className="flex items-center gap-3 mb-4">
                    <Bot className="h-6 w-6 text-blue-600" />
                    <h2 className="text-xl font-semibold">Ask MyBot about...</h2>
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">Start by selecting a topic.</p>
                </>
              )}
              
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Enter search term..."
                  className="pl-10 pr-10"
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

              {searchTerm && (
                <div className="mt-4 p-4 bg-muted rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Bot className="h-4 w-4" />
                    <span className="font-medium">Ask MyBot about "{searchTerm}"</span>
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
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <Bot className="h-12 w-12 text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">Start a conversation</h3>
                    <p className="text-sm text-muted-foreground text-center max-w-md">
                      Ask me anything! I'm here to help with research, analysis, explanations, and more.
                      I'll provide thorough, well-researched responses.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                messages.map((message, index) => (
                  <div
                    key={index}
                    className={`flex gap-4 ${
                      message.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`flex gap-3 max-w-[80%] ${
                        message.role === "user" ? "flex-row-reverse" : "flex-row"
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                          message.role === "user"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted"
                        }`}
                      >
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

                {searchResults && (
                  <div className="space-y-4">
                    {/* LinkedIn Results */}
                    {searchResults.linkedin && searchResults.linkedin.length > 0 && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Badge variant="secondary">LinkedIn Posts ({searchResults.linkedin.length})</Badge>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {searchResults.linkedin.slice(0, 5).map((post: any, index: number) => (
                            <div key={index} className="border-l-2 border-blue-500 pl-3">
                              <p className="text-sm">{post.post_text?.substring(0, 200)}...</p>
                              <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                                <span>{post.author_name}</span>
                                <span>•</span>
                                <span>{post.like_count} likes</span>
                              </div>
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    )}

                    {/* Podcast Results */}
                    {searchResults.podcasts && searchResults.podcasts.length > 0 && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Badge variant="secondary">Podcasts ({searchResults.podcasts.length})</Badge>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {searchResults.podcasts.slice(0, 5).map((episode: any, index: number) => (
                            <div key={index} className="border-l-2 border-green-500 pl-3">
                              <p className="font-medium text-sm">{episode.episode_title}</p>
                              <p className="text-sm">{episode.episode_summary?.substring(0, 200)}...</p>
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    )}

                    {/* Tweet Results */}
                    {searchResults.tweets && searchResults.tweets.length > 0 && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Badge variant="secondary">Tweets ({searchResults.tweets.length})</Badge>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {searchResults.tweets.slice(0, 5).map((tweet: any, index: number) => (
                            <div key={index} className="border-l-2 border-cyan-500 pl-3">
                              <p className="text-sm">{tweet.full_text?.substring(0, 200)}...</p>
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    )}

                    {/* YouTube Results */}
                    {searchResults.transcriptions && searchResults.transcriptions.length > 0 && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Badge variant="secondary">YouTube ({searchResults.transcriptions.length})</Badge>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {searchResults.transcriptions.slice(0, 5).map((transcript: any, index: number) => (
                            <div key={index} className="border-l-2 border-red-500 pl-3">
                              <p className="text-sm">{transcript.transcription?.substring(0, 200)}...</p>
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    )}

                    {/* TikTok Results */}
                    {searchResults.tiktokTranscriptions && searchResults.tiktokTranscriptions.length > 0 && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Badge variant="secondary">TikTok ({searchResults.tiktokTranscriptions.length})</Badge>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {searchResults.tiktokTranscriptions.slice(0, 5).map((tiktok: any, index: number) => (
                            <div key={index} className="border-l-2 border-purple-500 pl-3">
                              <p className="font-medium text-sm">{tiktok.title}</p>
                              <p className="text-sm">{tiktok.transcription?.substring(0, 200)}...</p>
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    )}
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        )}
      </div>

      {!showSearchResults && (
        <div className="border-t bg-background p-6">
          <div className="max-w-4xl mx-auto">
            {videoUrl && (
              <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <div className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-1">
                  Video Context:
                </div>
                <a 
                  href={videoUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline break-all"
                >
                  {videoUrl}
                </a>
              </div>
            )}
            <div className="flex gap-4">
              <Textarea
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={placeholderText}
                className="min-h-[60px] resize-none"
                disabled={chatMutation.isPending}
              />
              <Button
                onClick={handleSendMessage}
                disabled={!inputMessage.trim() || chatMutation.isPending}
                className="px-6"
              >
                {chatMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}