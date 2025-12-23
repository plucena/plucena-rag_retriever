import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Play, Bot, FileText } from "lucide-react";
import { TranscriptionDetailModal } from "./transcription-detail-modal";

interface TrendingTermsModalProps {
  isOpen: boolean;
  onClose: () => void;
  trendingTerm: string;
  onAskMyBot?: (row: any) => void;
}

export function TrendingTermsModal({ isOpen, onClose, trendingTerm, onAskMyBot }: TrendingTermsModalProps) {
  const [transcriptionModal, setTranscriptionModal] = useState<{
    isOpen: boolean;
    videoId: string;
    videoTitle: string;
    videoUrl: string;
  }>({
    isOpen: false,
    videoId: '',
    videoTitle: '',
    videoUrl: ''
  });
  const { data: videos, isLoading } = useQuery({
    queryKey: ['/api/youtube-transcriptions', { search: trendingTerm }],
    queryFn: async () => {
      const params = new URLSearchParams({
        search: trendingTerm,
        limit: '1000' // Get all matching videos
      });
      const response = await fetch(`/api/youtube-transcriptions?${params}`);
      if (!response.ok) throw new Error('Failed to fetch videos');
      return response.json();
    },
    enabled: isOpen && !!trendingTerm
  });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Play className="w-5 h-5" />
            Videos containing "{trendingTerm}"
          </DialogTitle>
          <DialogDescription>
            YouTube videos that contain the trending term "{trendingTerm}"
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : (
          <div className="space-y-4">
            {videos?.data?.length > 0 ? (
              <>
                <div className="flex items-center justify-between">
                  <Badge variant="secondary">
                    {videos.data.length} video{videos.data.length !== 1 ? 's' : ''} found
                  </Badge>
                </div>
                <div className="grid gap-4">
                  {videos.data.map((video: any) => {
                    const thumbnailUrl = video.videoid 
                      ? `https://img.youtube.com/vi/${video.videoid}/mqdefault.jpg` 
                      : '';
                    const summary = video.summary || 
                      (video.transcription ? 
                        (video.transcription.length > 200 ? video.transcription.substring(0, 200) + '...' : video.transcription) 
                        : 'No summary available');

                    return (
                      <div key={video.videoid} className="border rounded-lg p-4 hover:bg-gray-50">
                        <div className="flex gap-4">
                          {thumbnailUrl && (
                            <div className="flex-shrink-0">
                              <img 
                                src={thumbnailUrl} 
                                alt="Video thumbnail" 
                                className="w-32 h-24 object-cover rounded"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                              />
                            </div>
                          )}
                          <div className="flex-1 space-y-2">
                            <div className="text-sm text-gray-700 whitespace-pre-wrap">
                              {summary}
                            </div>
                            {video.created_time && (
                              <div className="text-xs text-gray-500">
                                {new Date(video.created_time).toLocaleString()}
                              </div>
                            )}
                            <div className="flex gap-2 flex-wrap">
                              {onAskMyBot && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => onAskMyBot(video)}
                                  className="text-xs"
                                >
                                  <Bot className="w-3 h-3 mr-1" />
                                  Ask MyBot
                                </Button>
                              )}
                              {video.url && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => window.open(video.url, '_blank')}
                                  className="text-xs"
                                >
                                  <ExternalLink className="w-3 h-3 mr-1" />
                                  Watch on YouTube
                                </Button>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setTranscriptionModal({
                                  isOpen: true,
                                  videoId: video.videoid,
                                  videoTitle: `Video ${video.videoid}`,
                                  videoUrl: video.url || `https://www.youtube.com/watch?v=${video.videoid}`
                                })}
                                className="text-xs"
                              >
                                <FileText className="w-3 h-3 mr-1" />
                                Read the Transcription
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="text-center py-8 text-gray-500">
                No videos found containing "{trendingTerm}"
              </div>
            )}
          </div>
        )}
      </DialogContent>

      <TranscriptionDetailModal
        isOpen={transcriptionModal.isOpen}
        onClose={() => setTranscriptionModal(prev => ({ ...prev, isOpen: false }))}
        videoId={transcriptionModal.videoId}
        videoTitle={transcriptionModal.videoTitle}
        videoUrl={transcriptionModal.videoUrl}
      />
    </Dialog>
  );
}