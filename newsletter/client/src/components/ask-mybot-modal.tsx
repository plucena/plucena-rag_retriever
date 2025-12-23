import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, Send, Bot, User } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

type Message = {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

interface AskMyBotModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMessage?: string;
  embedded?: boolean;
  autoSend?: boolean;
  simplified?: boolean;
  onTitleExtracted?: (title: string) => void;
  onContentExtracted?: (content: string) => void;
}

export function AskMyBotModal({ isOpen, onClose, initialMessage, embedded = false, autoSend = false, simplified = false, onTitleExtracted, onContentExtracted }: AskMyBotModalProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState("");

  // Set initial message when modal opens and auto-send if requested
  useEffect(() => {
    if (isOpen && initialMessage) {
      setInputMessage(initialMessage);
      
      // Auto-send the initial message if autoSend is true
      if (autoSend && !chatMutation.isPending) {
        const userMessage: Message = {
          role: "user",
          content: initialMessage,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, userMessage]);
        chatMutation.mutate(initialMessage);
        setInputMessage("");
      }
    }
  }, [isOpen, initialMessage, autoSend]);

  // Clear messages when modal closes OR when it opens (complete reset)
  useEffect(() => {
    if (!isOpen) {
      setMessages([]);
      setInputMessage("");
    } else {
      // CRITICAL: Always reset messages when modal opens to prevent token overflow
      setMessages([]);
    }
  }, [isOpen]);

  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      // With Gemini 1.5 Pro's 2M token support, we can include conversation history
      const conversationHistory = messages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      
      const response = await apiRequest("POST", "/api/gemini/chat", {
        message,
        conversationHistory
      });

      if (!response.ok) {
        throw new Error(`API Error: ${response.status}`);
      }
      
      const data = await response.json();
      
      return data;
    },
    onSuccess: (data) => {
      const content = data.content || data.text || "No response content received";
      
      // Extract title from AI response and notify parent
      const titleMatch = content.match(/\*\*([^*]+)\*\*/);
      if (titleMatch && titleMatch.length > 0 && onTitleExtracted) {
        const title = titleMatch[0].replace(/\*\*/g, '');
        onTitleExtracted(title);
      }

      // Clean content by removing the title
      const cleanContent = content.replace(/\*\*[^*]+\*\*\s*/, '').trim();
      
      // Notify parent with the full clean content
      if (onContentExtracted) {
        onContentExtracted(cleanContent);
      }

      setMessages(prev => [
        ...prev,
        {
          role: "assistant",
          content: cleanContent,
          timestamp: new Date()
        }
      ]);
    },
    onError: (error: any) => {
      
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

  // Render the chat content
  const chatContent = (
    <div className={`flex flex-col ${embedded ? 'min-h-0' : 'flex-1 overflow-hidden min-h-0'}`}>
      <ScrollArea className={`pr-4 mb-4 ${embedded ? 'max-h-[300px]' : 'flex-1'}`}>
        <div className="space-y-4">
          {messages.length === 0 ? (
            !embedded && (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Bot className="h-12 w-12 text-muted-foreground mb-4" />
              </div>
            )
          ) : (
            messages.map((message, index) => (
              <div
                key={index}
                className={`flex gap-3 ${
                  // In simplified mode, only show assistant messages
                  simplified && message.role === "user" ? "hidden" : 
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {message.role === "assistant" && (
                  <div className="flex-shrink-0">
                    <Bot className="h-6 w-6 text-primary mt-1" />
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-lg p-3 ${
                    message.role === "user"
                      ? "bg-primary text-primary-foreground ml-12"
                      : "bg-muted"
                  }`}
                >
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">
                    {message.content}
                  </div>
                  <div className="text-xs opacity-70 mt-2">
                    {message.timestamp.toLocaleTimeString()}
                  </div>
                </div>
                {message.role === "user" && !simplified && (
                  <div className="flex-shrink-0">
                    <User className="h-6 w-6 text-muted-foreground mt-1" />
                  </div>
                )}
              </div>
            ))
          )}
          {chatMutation.isPending && (
            <div className="flex gap-3 justify-start">
              <div className="flex-shrink-0">
                <Bot className="h-6 w-6 text-primary mt-1" />
              </div>
              <div className="bg-muted rounded-lg p-3">
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm text-muted-foreground">
                    Thinking...
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {!simplified && (
        <div className="border-t pt-4">
          <div className="flex gap-2">
            <Textarea
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Ask me anything..."
              className="flex-1 min-h-[80px] max-h-[120px] resize-none"
              disabled={chatMutation.isPending}
            />
            <Button
              onClick={handleSendMessage}
              disabled={!inputMessage.trim() || chatMutation.isPending}
              size="lg"
              className="px-4"
            >
              {chatMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );

  // If embedded, return just the content with dynamic height
  if (embedded) {
    return (
      <div className="flex flex-col">
        {chatContent}
      </div>
    );
  }

  // Otherwise return the full modal
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <Bot className="h-6 w-6 text-primary" />
            <div>
              <span className="text-xl font-bold">MyBot</span>
              <p className="text-sm text-muted-foreground font-normal">
                Research mode - Get detailed, well-researched answers
              </p>
            </div>
          </DialogTitle>
        </DialogHeader>

        {chatContent}
      </DialogContent>
    </Dialog>
  );
}