import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface AddRecordModalProps {
  platform: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function AddRecordModal({ platform, isOpen, onClose }: AddRecordModalProps) {
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    authorName: "",
    url: "",
    platformVideoId: "",
    content: "",
    videoId: "",
    title: "",
  });

  const handleSave = () => {
    // TODO: Implement save functionality with API call
    toast({
      title: "Record Added",
      description: `${platform} record has been added successfully.`,
    });
    onClose();
    setFormData({
      authorName: "",
      url: "",
      platformVideoId: "",
      content: "",
      videoId: "",
      title: "",
    });
  };

  const renderPlatformFields = () => {
    switch (platform) {
      case "linkedin":
        return (
          <>
            <div>
              <Label htmlFor="authorName">Author Name</Label>
              <Input
                id="authorName"
                value={formData.authorName}
                onChange={(e) => setFormData({ ...formData, authorName: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="url">Post URL</Label>
              <Input
                id="url"
                type="url"
                value={formData.url}
                onChange={(e) => setFormData({ ...formData, url: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="content">Content</Label>
              <Textarea
                id="content"
                rows={4}
                placeholder="Enter post content..."
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              />
            </div>
          </>
        );
      
      case "tweets":
        return (
          <>
            <div>
              <Label htmlFor="authorName">Author Name</Label>
              <Input
                id="authorName"
                value={formData.authorName}
                onChange={(e) => setFormData({ ...formData, authorName: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="url">Tweet URL</Label>
              <Input
                id="url"
                type="url"
                value={formData.url}
                onChange={(e) => setFormData({ ...formData, url: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="content">Tweet Text</Label>
              <Textarea
                id="content"
                rows={4}
                placeholder="Enter tweet content..."
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              />
            </div>
          </>
        );

      case "youtube":
        return (
          <>
            <div>
              <Label htmlFor="videoId">Video ID</Label>
              <Input
                id="videoId"
                value={formData.videoId}
                onChange={(e) => setFormData({ ...formData, videoId: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="url">Video URL</Label>
              <Input
                id="url"
                type="url"
                value={formData.url}
                onChange={(e) => setFormData({ ...formData, url: e.target.value })}
              />
            </div>
          </>
        );

      case "tiktok":
        return (
          <>
            <div>
              <Label htmlFor="videoId">Video ID</Label>
              <Input
                id="videoId"
                value={formData.videoId}
                onChange={(e) => setFormData({ ...formData, videoId: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="platformVideoId">Platform Video ID</Label>
              <Input
                id="platformVideoId"
                value={formData.platformVideoId}
                onChange={(e) => setFormData({ ...formData, platformVideoId: e.target.value })}
              />
            </div>
          </>
        );

      case "podcasts":
        return (
          <>
            <div>
              <Label htmlFor="title">Episode Title</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="url">Episode URL</Label>
              <Input
                id="url"
                type="url"
                value={formData.url}
                onChange={(e) => setFormData({ ...formData, url: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="content">Description</Label>
              <Textarea
                id="content"
                rows={4}
                placeholder="Enter episode description..."
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              />
            </div>
          </>
        );

      default:
        return null;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl max-h-screen overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl font-semibold text-gray-800">
              Add New {platform.charAt(0).toUpperCase() + platform.slice(1)} Record
            </DialogTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>
          <DialogDescription>
            Create a new {platform} record with the information below
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          {renderPlatformFields()}
          
          <div className="flex gap-3 pt-4">
            <Button variant="outline" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button onClick={handleSave} className="flex-1">
              Save Record
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
