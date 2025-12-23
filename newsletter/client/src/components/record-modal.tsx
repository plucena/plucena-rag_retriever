import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface RecordModalProps {
  table: string;
  isOpen: boolean;
  onClose: () => void;
  record?: any;
  onSuccess: () => void;
}

const tableSchemas = {
  linkedin: {
    fields: [
      { name: 'post_urn', label: 'Post URN', type: 'text', required: true },
      { name: 'author_name', label: 'Author Name', type: 'text' },
      { name: 'text_content', label: 'Content', type: 'textarea' },
      { name: 'num_likes', label: 'Likes', type: 'number' },
      { name: 'num_comments', label: 'Comments', type: 'number' },
      { name: 'num_shares', label: 'Shares', type: 'number' },
      { name: 'author_type', label: 'Author Type', type: 'select', options: ['PERSON', 'ORGANIZATION'] },
      { name: 'post_url', label: 'Post URL', type: 'url' },
      { name: 'posted_at_iso', label: 'Posted Date', type: 'datetime-local' }
    ]
  },
  podcasts: {
    fields: [
      { name: 'episode_guid', label: 'Episode GUID', type: 'text', required: true },
      { name: 'feed_title', label: 'Feed Title', type: 'text', required: true },
      { name: 'feed_description', label: 'Feed Description', type: 'textarea', required: true },
      { name: 'feed_link', label: 'Feed Link', type: 'url', required: true },
      { name: 'feed_author', label: 'Feed Author', type: 'text' },
      { name: 'episode_title', label: 'Episode Title', type: 'text', required: true },
      { name: 'episode_description', label: 'Episode Description', type: 'textarea', required: true },
      { name: 'episode_link', label: 'Episode Link', type: 'url', required: true },
      { name: 'episode_summary', label: 'Episode Summary', type: 'textarea' }
    ]
  },
  tweets: {
    fields: [
      { name: 'id', label: 'Tweet ID', type: 'number', required: true },
      { name: 'author_name', label: 'Author Name', type: 'text' },
      { name: 'author_username', label: 'Username', type: 'text' },
      { name: 'url', label: 'Tweet URL', type: 'url' },
      { name: 'full_text', label: 'Tweet Text', type: 'textarea' }
    ]
  },
  'youtube-transcriptions': {
    fields: [
      { name: 'videoid', label: 'Video ID', type: 'text', required: true },
      { name: 'url', label: 'Video URL', type: 'url', required: true },
      { name: 'transcription', label: 'Transcription', type: 'textarea' }
    ]
  },
  'youtube-videos': {
    fields: [
      { name: 'videoid', label: 'Video ID', type: 'text', required: true },
      { name: 'url', label: 'Video URL', type: 'url', required: true },
      { name: 'parsed', label: 'Parsed', type: 'checkbox' }
    ]
  }
};

const tableEndpoints = {
  linkedin: '/api/linkedin',
  podcasts: '/api/podcasts', 
  tweets: '/api/tweets',
  'youtube-transcriptions': '/api/youtube-transcriptions',
  'youtube-videos': '/api/youtube-videos'
};

export function RecordModal({ table, isOpen, onClose, record, onSuccess }: RecordModalProps) {
  const [formData, setFormData] = useState<Record<string, any>>({});
  const { toast } = useToast();

  const schema = tableSchemas[table as keyof typeof tableSchemas];
  const endpoint = tableEndpoints[table as keyof typeof tableEndpoints];

  useEffect(() => {
    if (record) {
      setFormData(record);
    } else {
      setFormData({});
    }
  }, [record, isOpen]);

  const saveMutation = useMutation({
    mutationFn: async (data: any) => {
      if (record) {
        // Update existing record
        const primaryKey = record[schema.fields[0].name];
        return apiRequest("PUT", `${endpoint}/${encodeURIComponent(primaryKey)}`, data);
      } else {
        // Create new record
        return apiRequest("POST", endpoint, data);
      }
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: `Record ${record ? 'updated' : 'created'} successfully`,
      });
      onSuccess();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || `Failed to ${record ? 'update' : 'create'} record`,
        variant: "destructive",
      });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Basic validation
    const requiredFields = schema.fields.filter(field => field.required);
    for (const field of requiredFields) {
      if (!formData[field.name]) {
        toast({
          title: "Validation Error",
          description: `${field.label} is required`,
          variant: "destructive",
        });
        return;
      }
    }

    saveMutation.mutate(formData);
  };

  const handleInputChange = (name: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  if (!schema) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle>
              {record ? 'Edit Record' : 'Add New Record'}
            </DialogTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {schema.fields.map((field) => (
              <div key={field.name} className={field.type === 'textarea' ? 'md:col-span-2' : ''}>
                <Label htmlFor={field.name}>
                  {field.label}
                  {field.required && <span className="text-red-500 ml-1">*</span>}
                </Label>
                
                {field.type === 'select' ? (
                  <Select
                    value={formData[field.name] || ''}
                    onValueChange={(value) => handleInputChange(field.name, value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={`Select ${field.label.toLowerCase()}...`} />
                    </SelectTrigger>
                    <SelectContent>
                      {field.options?.map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : field.type === 'textarea' ? (
                  <Textarea
                    id={field.name}
                    rows={4}
                    value={formData[field.name] || ''}
                    onChange={(e) => handleInputChange(field.name, e.target.value)}
                    required={field.required}
                  />
                ) : field.type === 'checkbox' ? (
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={field.name}
                      checked={formData[field.name] || false}
                      onChange={(e) => handleInputChange(field.name, e.target.checked)}
                      className="rounded border-gray-300"
                    />
                    <Label htmlFor={field.name} className="text-sm font-normal">
                      {field.label}
                    </Label>
                  </div>
                ) : (
                  <Input
                    id={field.name}
                    type={field.type}
                    value={formData[field.name] || ''}
                    onChange={(e) => {
                      const value = field.type === 'number' ? Number(e.target.value) : e.target.value;
                      handleInputChange(field.name, value);
                    }}
                    required={field.required}
                  />
                )}
              </div>
            ))}
          </div>
          
          <div className="flex items-center justify-end space-x-3 pt-6 border-t border-gray-200">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Record'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
