import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Loader2, User, MessageCircle, Bot, Sparkles, Users, Send } from "lucide-react";

interface Influencer {
  name: string;
  platform: string;
  topic?: string;
  url?: string;
  content_summary?: string;
}

interface OrganizedCategory {
  name: string;
  description: string;
  influencers: string[];
}

interface OrganizedData {
  categories: OrganizedCategory[];
  summary: string;
}

interface ChatMessage {
  influencer: string;
  message: string;
  timestamp: string;
}

export default function InfluencersPage() {
  const [selectedInfluencer, setSelectedInfluencer] = useState<Influencer | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessage, setChatMessage] = useState("");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [organizedData, setOrganizedData] = useState<OrganizedData | null>(null);
  const queryClient = useQueryClient();

  // Fetch influencers
  const { data: influencers = [], isLoading: loadingInfluencers } = useQuery({
    queryKey: ["/api/influencers"],
    queryFn: async () => {
      const response = await fetch("/api/influencers");
      if (!response.ok) throw new Error("Failed to fetch influencers");
      return response.json() as Promise<Influencer[]>;
    },
  });

  // Organize influencers with AI
  const organizeMutation = useMutation({
    mutationFn: async (influencers: Influencer[]) => {
      const response = await fetch("/api/influencers/organize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ influencers }),
      });
      if (!response.ok) throw new Error("Failed to organize influencers");
      return response.json() as Promise<OrganizedData>;
    },
    onSuccess: (data) => {
      setOrganizedData(data);
    },
  });

  // Chat with influencer
  const chatMutation = useMutation({
    mutationFn: async ({ name, message }: { name: string; message: string }) => {
      const response = await fetch(`/api/influencers/chat/${encodeURIComponent(name)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (!response.ok) throw new Error("Failed to chat with influencer");
      return response.json() as Promise<ChatMessage>;
    },
    onSuccess: (data) => {
      setChatHistory(prev => [...prev, data]);
      setChatMessage("");
    },
  });

  const handleOrganizeInfluencers = () => {
    if (influencers.length > 0) {
      organizeMutation.mutate(influencers);
    }
  };

  const handleTalkToInfluencer = (influencer: Influencer) => {
    setSelectedInfluencer(influencer);
    setIsChatOpen(true);
    setChatHistory([]);
  };

  const handleSendMessage = () => {
    if (chatMessage.trim() && selectedInfluencer) {
      chatMutation.mutate({
        name: selectedInfluencer.name,
        message: chatMessage,
      });
    }
  };

  const getPlatformIcon = (platform: string) => {
    if (platform.includes("LinkedIn")) return "💼";
    if (platform.includes("Podcast")) return "🎙️";
    if (platform.includes("Twitter") || platform.includes("X")) return "🐦";
    if (platform.includes("YouTube")) return "▶️";
    if (platform.includes("TikTok")) return "🎵";
    return "👤";
  };

  const renderInfluencerGrid = (influencersToShow: Influencer[]) => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {influencersToShow.map((influencer, index) => (
        <Card key={`${influencer.name}-${index}`} className="hover:shadow-lg transition-shadow">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-2xl">{getPlatformIcon(influencer.platform)}</span>
              <Badge variant="secondary" className="text-xs">
                {influencer.platform}
              </Badge>
            </div>
            <CardTitle className="text-lg font-semibold text-gray-900 line-clamp-2">
              {influencer.name}
            </CardTitle>
            <CardDescription className="text-sm text-gray-600">
              {influencer.topic || "General Content"}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-sm text-gray-700 mb-4 line-clamp-3">
              {influencer.content_summary || "Content creator and thought leader"}
            </p>
            <div className="flex gap-2">
              <Button
                onClick={() => handleTalkToInfluencer(influencer)}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                size="sm"
              >
                <MessageCircle className="h-4 w-4 mr-2" />
                Talk to {influencer.name.split(' ')[0]}
              </Button>
              {influencer.url && (
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                >
                  <a
                    href={influencer.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1"
                  >
                    <User className="h-3 w-3" />
                  </a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );

  if (loadingInfluencers) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p>Loading influencers from trusted sources...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6">
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
              <Users className="h-8 w-8 text-blue-600" />
              Influencers
            </h1>
            <p className="text-gray-600 mt-2">
              Connect with thought leaders and content creators from your trusted sources
            </p>
          </div>
          
          {influencers.length > 0 && (
            <Button
              onClick={handleOrganizeInfluencers}
              disabled={organizeMutation.isPending}
              className="bg-purple-600 hover:bg-purple-700 text-white"
            >
              {organizeMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 mr-2" />
              )}
              Organize with MyBot AI
            </Button>
          )}
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <div className="flex items-center gap-2 mb-2">
            <Bot className="h-5 w-5 text-blue-600" />
            <span className="font-medium text-blue-900">Powered by MyBot AI</span>
          </div>
          <p className="text-blue-800 text-sm">
            Discover and interact with {influencers.length} influencers from your trusted content sources. 
            Use "Talk to" buttons to have AI-powered conversations based on their expertise and content.
          </p>
        </div>
      </div>

      {organizedData ? (
        <div className="space-y-8">
          <div className="bg-gradient-to-r from-purple-100 to-blue-100 p-6 rounded-lg border">
            <h2 className="text-2xl font-bold text-gray-900 mb-2 flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-purple-600" />
              AI-Organized Categories
            </h2>
            <p className="text-gray-700 mb-4">{organizedData.summary}</p>
            <p className="text-sm text-gray-600">
              Categories created by MyBot AI based on expertise, platforms, and content focus
            </p>
          </div>
          
          {organizedData.categories.map((category, index) => {
            const categoryInfluencers = influencers.filter(inf => 
              category.influencers.some(name => 
                name.toLowerCase().includes(inf.name.toLowerCase()) || 
                inf.name.toLowerCase().includes(name.toLowerCase())
              )
            );
            
            return (
              <div key={index} className="space-y-4">
                <div className="border-l-4 border-purple-500 pl-4">
                  <h3 className="text-xl font-semibold text-gray-900">
                    {category.name}
                  </h3>
                  <p className="text-gray-600 text-sm">
                    {category.description}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {categoryInfluencers.length} influencer{categoryInfluencers.length !== 1 ? 's' : ''}
                  </p>
                </div>
                {renderInfluencerGrid(categoryInfluencers)}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-gray-900">
              All Influencers ({influencers.length})
            </h2>
          </div>
          {renderInfluencerGrid(influencers)}
        </div>
      )}

      {influencers.length === 0 && (
        <div className="text-center py-12">
          <Users className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-600 mb-2">No Influencers Found</h3>
          <p className="text-gray-500">
            No influencers found in your trusted sources. Add content sources or import data to see influencers here.
          </p>
        </div>
      )}

      {/* Chat Dialog */}
      <Dialog open={isChatOpen} onOpenChange={setIsChatOpen}>
        <DialogContent className="max-w-2xl max-h-[600px] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5" />
              Chat with {selectedInfluencer?.name}
            </DialogTitle>
            <DialogDescription>
              AI-powered conversation based on {selectedInfluencer?.name}'s expertise in {selectedInfluencer?.topic || "their field"}
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto space-y-4 min-h-[300px] max-h-[400px] p-4 bg-gray-50 rounded-lg">
            {chatHistory.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Bot className="h-12 w-12 mx-auto mb-3 text-gray-400" />
                <p>Start a conversation with {selectedInfluencer?.name}</p>
                <p className="text-sm mt-1">Ask about their expertise, insights, or content</p>
              </div>
            ) : (
              chatHistory.map((chat, index) => (
                <div key={index} className="space-y-3">
                  <div className="bg-white p-3 rounded-lg shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                      <Bot className="h-4 w-4 text-green-600" />
                      <span className="font-medium text-green-800">{chat.influencer}</span>
                      <span className="text-xs text-gray-500">
                        {new Date(chat.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-gray-800 whitespace-pre-wrap">{chat.message}</p>
                  </div>
                </div>
              ))
            )}
            {chatMutation.isPending && (
              <div className="flex items-center gap-2 text-gray-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm">{selectedInfluencer?.name} is thinking...</span>
              </div>
            )}
          </div>
          
          <div className="flex gap-2 pt-4">
            <Textarea
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              placeholder={`Ask ${selectedInfluencer?.name} anything about ${selectedInfluencer?.topic || "their expertise"}...`}
              className="flex-1 min-h-[60px] max-h-[120px]"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
            />
            <Button
              onClick={handleSendMessage}
              disabled={!chatMessage.trim() || chatMutation.isPending}
              className="bg-green-600 hover:bg-green-700 self-end"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}