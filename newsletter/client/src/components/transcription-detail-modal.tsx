import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, X, ExternalLink } from "lucide-react";

interface TranscriptionDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoId: string;
  videoTitle: string;
  videoUrl: string;
}

export function TranscriptionDetailModal({
  isOpen,
  onClose,
  videoId,
  videoTitle,
  videoUrl,
}: TranscriptionDetailModalProps) {
  const { data: transcription, isLoading, error } = useQuery({
    queryKey: ['/api/youtube-transcriptions', videoId],
    enabled: isOpen && !!videoId,
  }) as { data: { transcription?: string } | undefined; isLoading: boolean; error: any };

  // Debug logging
  if (isOpen && videoId) {
    console.log("TranscriptionDetailModal Debug:");
    console.log("- videoId:", videoId);
    console.log("- isLoading:", isLoading);
    console.log("- error:", error);
    console.log("- transcription data:", transcription);
    console.log("- has transcription text:", !!transcription?.transcription);
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <div className="flex items-start justify-between">
            <div className="flex-1 pr-4">
              <DialogTitle className="text-lg font-semibold mb-2">
                Full Transcription
              </DialogTitle>
              <h3 className="text-base font-medium text-gray-700 mb-2">
                {videoTitle}
              </h3>
              <a
                href={videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800 transition-colors"
              >
                <ExternalLink className="w-4 h-4 mr-1" />
                Watch on YouTube
              </a>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </DialogHeader>

        <div className="flex-1 min-h-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-48">
              <Loader2 className="w-6 h-6 animate-spin mr-2" />
              <span>Loading transcription...</span>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center h-48 text-red-600">
              <span>Error loading transcription. Please try again.</span>
            </div>
          ) : !transcription?.transcription ? (
            <div className="flex items-center justify-center h-48 text-gray-500">
              <span>No transcription available for this video.</span>
            </div>
          ) : (
            <ScrollArea className="h-full">
              <div className="p-4 bg-gray-50 rounded-lg">
                <div className="whitespace-pre-wrap text-sm leading-relaxed text-gray-800">
                  {transcription.transcription}
                </div>
              </div>
            </ScrollArea>
          )}
        </div>

        <DialogFooter className="flex-shrink-0 mt-4">
          <Button onClick={onClose} variant="outline">
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}