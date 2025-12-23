import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Copy, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface TranscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  transcription: any;
}

export function TranscriptionModal({ isOpen, onClose, transcription }: TranscriptionModalProps) {
  const { toast } = useToast();

  if (!transcription) return null;

  const handleCopyTranscription = () => {
    if (transcription.transcription) {
      navigator.clipboard.writeText(transcription.transcription);
      toast({
        title: "Copied",
        description: "Transcription copied to clipboard",
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            YouTube Video Transcription
            {transcription.url && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(transcription.url, '_blank')}
              >
                <ExternalLink className="h-4 w-4 mr-1" />
                View Video
              </Button>
            )}
          </DialogTitle>
        </DialogHeader>
        
        <div className="flex-1 flex flex-col min-h-0">
          {/* Video Info */}
          <div className="mb-4 p-4 bg-muted rounded-lg">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {transcription.videoid && (
                <div className="flex items-center gap-2">
                  <img 
                    src={`https://img.youtube.com/vi/${transcription.videoid}/mqdefault.jpg`}
                    alt="Video Thumbnail"
                    className="w-24 h-18 object-cover rounded"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <div>
                    <div className="text-sm text-muted-foreground">{transcription.videoid}</div>
                  </div>
                </div>
              )}
              
              {transcription.created_time && (
                <div>
                  <div className="text-sm font-medium">Created:</div>
                  <div className="text-sm text-muted-foreground">
                    {new Date(transcription.created_time).toLocaleString()}
                  </div>
                </div>
              )}
            </div>
            
            {transcription.url && (
              <div className="mt-3">
                <div className="text-sm font-medium">URL:</div>
                <a 
                  href={transcription.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-blue-600 hover:text-blue-800 underline break-all"
                >
                  {transcription.url}
                </a>
              </div>
            )}
          </div>

          {/* Transcription Content */}
          <div className="flex-1 min-h-0">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-lg font-semibold">Full Transcription</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyTranscription}
                disabled={!transcription.transcription}
              >
                <Copy className="h-4 w-4 mr-1" />
                Copy
              </Button>
            </div>
            
            <ScrollArea className="h-[400px] w-full border rounded-md p-4">
              {transcription.transcription ? (
                <div className="whitespace-pre-wrap text-sm leading-relaxed">
                  {transcription.transcription}
                </div>
              ) : (
                <div className="text-center text-muted-foreground py-8">
                  No transcription available for this video
                </div>
              )}
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}