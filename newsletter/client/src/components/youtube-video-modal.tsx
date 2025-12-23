import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface YoutubeVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function YoutubeVideoModal({ isOpen, onClose, onSuccess }: YoutubeVideoModalProps) {
  const [videoid, setVideoid] = useState("");
  const [url, setUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!videoid.trim() || !url.trim()) {
      toast({
        title: "Validation Error",
        description: "Both Video ID and URL are required",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await apiRequest("POST", "/api/youtube-videos", {
        videoid: videoid.trim(),
        url: url.trim(),
        parsed: false // Default to unparsed for queue
      });

      if (response.ok) {
        toast({
          title: "Success",
          description: "Video added to queue successfully",
        });
        
        // Clear form
        setVideoid("");
        setUrl("");
        
        // Refresh the data
        queryClient.invalidateQueries({ queryKey: ["/api/youtube-queue"] });
        queryClient.invalidateQueries({ queryKey: ["/api/youtube-videos"] });
        
        onSuccess();
        onClose();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to add video");
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to add video to queue",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setVideoid("");
    setUrl("");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Video to Queue</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="videoid">Video ID</Label>
            <Input
              id="videoid"
              value={videoid}
              onChange={(e) => setVideoid(e.target.value)}
              placeholder="Enter YouTube video ID"
              disabled={isSubmitting}
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="url">URL</Label>
            <Input
              id="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Enter YouTube video URL"
              disabled={isSubmitting}
            />
          </div>
          
          <div className="flex justify-end space-x-2">
            <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Adding..." : "Add Video"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}