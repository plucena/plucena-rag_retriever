import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { 
  Eye,
  Edit, 
  Trash2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  MessageCircle,
  FileText,
  ExternalLink,
  Bot
} from "lucide-react";

interface DataTableProps {
  table: string;
  data: any[];
  loading: boolean;
  onEdit: (record: any) => void;
  onDelete: (record: any) => void;
  onSort: (column: string) => void;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  selectedRows: Set<string>;
  onSelectRows: (rows: Set<string>) => void;
  searchTerm?: string;
  onAskMyBot?: (record: any) => void;
  onViewTranscription?: (record: any) => void;
}

const tableColumns = {
  linkedin: [
    { key: 'author_engagement', label: 'Author & Engagement', sortable: false },
    { key: 'content_posted', label: 'Content & Posted Date', sortable: false },
  ],
  podcasts: [
    { key: 'feed_title_author', label: 'Feed Title & Author', sortable: false },
    { key: 'episode_title_link', label: 'Episode Title & Link', sortable: false },
  ],
  tweets: [
    { key: 'author_info', label: 'Author', sortable: true },
    { key: 'full_text', label: 'Tweet Text', sortable: false },
    { key: 'created_at', label: 'Created', sortable: true },
  ],
  'youtube-transcriptions': [
    { key: 'thumbnail_url_created', label: 'Thumbnail & Created', sortable: false },
    { key: 'transcription_summary', label: 'Summary', sortable: false },
  ],
  'youtube-videos': [
    { key: 'videoid', label: 'Video ID', sortable: true },
    { key: 'url', label: 'URL', sortable: false },
    { key: 'parsed', label: 'Parsed', sortable: true },
    { key: 'createdat', label: 'Created', sortable: true },
  ],
  'youtube-queue': [
    { key: 'videoid', label: 'Video ID', sortable: true },
    { key: 'url', label: 'URL', sortable: false },
    { key: 'parsed', label: 'Parsed', sortable: true },
    { key: 'createdat', label: 'Created', sortable: true },
  ],
  'tiktok-queue': [
    { key: 'videoid', label: 'Video ID', sortable: true },
    { key: 'url', label: 'URL', sortable: false },
    { key: 'parsed', label: 'Parsed', sortable: true },
    { key: 'createdat', label: 'Created', sortable: true },
  ],
  'tiktok-transcriptions': [
    { key: 'url_title_description_transcription', label: 'URL, Title, Description & Transcription', sortable: false },
  ]
};

export function DataTable({ 
  table, 
  data, 
  loading, 
  onEdit, 
  onDelete, 
  onSort, 
  sortBy, 
  sortOrder,
  selectedRows,
  onSelectRows,
  searchTerm = '',
  onAskMyBot,
  onViewTranscription
}: DataTableProps) {
  const columns = tableColumns[table as keyof typeof tableColumns] || [];

  // Helper function to highlight search terms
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

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const allIds = data.map(row => {
        // Get primary key based on table
        if (table === 'tweets') return row.id?.toString();
        if (table === 'linkedin') return row.post_urn;
        if (table === 'podcasts') return row.episode_guid;
        return row.videoid;
      }).filter(Boolean);
      onSelectRows(new Set(allIds));
    } else {
      onSelectRows(new Set());
    }
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    const newSelected = new Set(selectedRows);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    onSelectRows(newSelected);
  };

  const getRowId = (row: any) => {
    if (table === 'tweets') return row.id?.toString();
    if (table === 'linkedin') return row.post_urn;
    if (table === 'podcasts') return row.episode_guid;
    return row.videoid;
  };

  const formatCellValue = (value: any, key: string, row?: any) => {
    // Handle combined author and engagement for LinkedIn
    if (key === 'author_engagement' && row) {
      const authorName = row.author_name || '';
      const likes = row.num_likes || 0;
      const comments = row.num_comments || 0;
      const shares = row.num_shares || 0;
      return (
        <div className="whitespace-pre-line">
          <div className="font-medium">{highlightSearchTerm(authorName, searchTerm)}</div>
          <div className="text-gray-600 text-sm">
            👍 {likes} • 💬 {comments} • 🔄 {shares}
          </div>
        </div>
      );
    }
    
    // Handle combined content and posted date for LinkedIn
    if (key === 'content_posted' && row) {
      const content = row.text_content || '';
      const postedDate = row.posted_at_iso || '';
      return (
        <div className="whitespace-pre-line">
          <div className="max-w-lg whitespace-pre-wrap break-words">{highlightSearchTerm(content, searchTerm)}</div>
          {postedDate && (
            <div className="text-gray-600 text-sm mt-2">
              Posted: {new Date(postedDate).toLocaleString()}
            </div>
          )}
        </div>
      );
    }
    
    // Handle combined feed title and author for podcasts
    if (key === 'feed_title_author' && row) {
      const feedTitle = row.feed_title || '';
      const feedAuthor = row.feed_author || '';
      return (
        <div className="whitespace-pre-line">
          <div className="font-medium">{highlightSearchTerm(feedTitle, searchTerm)}</div>
          <div className="text-gray-600 text-sm">{highlightSearchTerm(feedAuthor, searchTerm)}</div>
        </div>
      );
    }
    
    // Handle combined episode title and link for podcasts
    if (key === 'episode_title_link' && row) {
      const episodeTitle = row.episode_title || '';
      const episodeLink = row.episode_link || '';
      const episodeSummary = row.episode_summary || '';
      return (
        <div className="whitespace-pre-line">
          <div className="font-medium">{highlightSearchTerm(episodeTitle, searchTerm)}</div>
          {episodeLink && (
            <div className="text-sm">
              <a 
                href={episodeLink} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-blue-600 hover:text-blue-800 underline break-all"
              >
                {episodeLink}
              </a>
            </div>
          )}
          {episodeSummary && (
            <div className="text-sm text-gray-600 mt-1">
              {highlightSearchTerm(episodeSummary, searchTerm)}
            </div>
          )}
        </div>
      );
    }
    
    // Handle thumbnail and created time for YouTube transcriptions
    if (key === 'thumbnail_url_created' && row) {
      const videoId = row.videoid || '';
      const createdTime = row.created_time || '';
      const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg` : '';
      
      return (
        <div className="whitespace-pre-line">
          {thumbnailUrl && (
            <div className="mb-2">
              <img 
                src={thumbnailUrl} 
                alt="YouTube Video Thumbnail" 
                className="w-32 h-24 object-cover rounded"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
          )}
          {createdTime && (
            <div className="text-sm text-gray-600 mb-2">
              {new Date(createdTime).toLocaleString()}
            </div>
          )}
        </div>
      );
    }
    
    // Handle transcription summary for YouTube transcriptions
    if (key === 'transcription_summary' && row) {
      const summary = row.summary || '';
      const transcription = row.transcription || '';
      const url = row.url || '';
      const displayText = summary || 
        (transcription ? (transcription.length > 400 ? transcription.substring(0, 400) + '...' : transcription) : 'No summary available');
      
      return (
        <div className="space-y-2">
          <div className="text-sm text-gray-700 whitespace-pre-wrap max-w-lg">
            {highlightSearchTerm(displayText, searchTerm)}
          </div>
          <div className="flex gap-2 flex-wrap">
            {onViewTranscription && transcription && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onViewTranscription(row)}
                className="text-xs"
              >
                <FileText className="w-3 h-3 mr-1" />
                View Full Transcription
              </Button>
            )}
            {onAskMyBot && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onAskMyBot(row)}
                className="text-xs"
              >
                <Bot className="w-3 h-3 mr-1" />
                Ask MyBot
              </Button>
            )}
            {url && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open(url, '_blank')}
                className="text-xs"
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                Watch Video
              </Button>
            )}
          </div>
        </div>
      );
    }
    
    // Handle combined URL, title, description and transcription for TikTok transcriptions
    if (key === 'url_title_description_transcription' && row) {
      const videourl = row.videourl || '';
      const title = row.title || '';
      const description = row.description || '';
      const transcription = row.transcription || '';
      
      return (
        <div className="whitespace-pre-line">
          {videourl && (
            <div className="text-sm mb-2">
              <a 
                href={videourl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-blue-600 hover:text-blue-800 underline break-all"
              >
                {videourl}
              </a>
            </div>
          )}
          {title && (
            <div className="font-medium text-sm mb-2">
              {highlightSearchTerm(title, searchTerm)}
            </div>
          )}
          {description && (
            <div className="text-sm text-gray-600 mb-2">
              <strong>Description:</strong> {highlightSearchTerm(description, searchTerm)}
            </div>
          )}
          {transcription && (
            <div className="text-sm text-gray-800">
              <strong>Transcription:</strong> {highlightSearchTerm(transcription, searchTerm)}
            </div>
          )}
        </div>
      );
    }
    
    // Handle combined author info for tweets
    if (key === 'author_info') {
      const authorName = row.author_name || '';
      const authorUsername = row.author_username || '';
      if (!authorName && !authorUsername) return '-';
      return (
        <div>
          {authorName && <div className="font-medium">{authorName}</div>}
          {authorUsername && <div className="text-gray-600 text-sm">@{authorUsername}</div>}
        </div>
      );
    }
    
    if (value === null || value === undefined) return '-';
    
    if (key === 'parsed') {
      return value ? <Badge variant="default">Yes</Badge> : <Badge variant="secondary">No</Badge>;
    }
    
    if (key.includes('url') || key.includes('link')) {
      return (
        <a 
          href={value} 
          target="_blank" 
          rel="noopener noreferrer"
          className="text-blue-600 hover:text-blue-800 underline truncate block max-w-xs"
        >
          {value}
        </a>
      );
    }
    
    if (key.includes('date') || key.includes('time') || key.includes('created') || key.includes('posted')) {
      try {
        return new Date(value).toLocaleString();
      } catch {
        return value;
      }
    }
    
    // Handle author names - break into multiple lines if > 20 characters
    if (key === 'author_name' && typeof value === 'string' && value.length > 20) {
      const words = value.split(' ');
      const lines = [];
      let currentLine = '';
      
      for (const word of words) {
        if ((currentLine + ' ' + word).length <= 20) {
          currentLine = currentLine ? currentLine + ' ' + word : word;
        } else {
          if (currentLine) lines.push(currentLine);
          currentLine = word;
        }
      }
      if (currentLine) lines.push(currentLine);
      
      return (
        <div>
          {lines.map((line, index) => (
            <div key={index}>{line}</div>
          ))}
        </div>
      );
    }
    
    // Show full text for content fields, truncate others
    if (typeof value === 'string' && value.length > 100) {
      // Don't truncate content fields (text_content, full_text, transcription)
      if (key === 'text_content' || key === 'full_text' || key === 'transcription') {
        return (
          <div className="max-w-lg whitespace-pre-wrap break-words">
            {highlightSearchTerm(value, searchTerm)}
            {/* Add Ask MyBot button for YouTube transcriptions */}
            {key === 'transcription' && table === 'youtube-transcriptions' && onAskMyBot && (
              <div className="mt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onAskMyBot(row)}
                  className="text-xs"
                >
                  <MessageCircle className="w-3 h-3 mr-1" />
                  Ask MyBot
                </Button>
              </div>
            )}
          </div>
        );
      }
      // Truncate other long text fields
      return (
        <span className="truncate block max-w-md" title={value}>
          {value.substring(0, 100)}...
        </span>
      );
    }
    
    return value;
  };

  const SortIcon = ({ column }: { column: string }) => {
    if (sortBy !== column) {
      return <ArrowUpDown className="w-4 h-4 ml-1 text-gray-400" />;
    }
    return sortOrder === 'asc' ? 
      <ArrowUp className="w-4 h-4 ml-1 text-gray-600" /> : 
      <ArrowDown className="w-4 h-4 ml-1 text-gray-600" />;
  };

  if (loading) {
    return (
      <div className="p-6 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
        <p className="mt-2 text-gray-500">Loading data...</p>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="p-6 text-center text-gray-500">
        No records found
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-6 py-3 text-left">
              <Checkbox
                checked={selectedRows.size === data.length && data.length > 0}
                onCheckedChange={handleSelectAll}
              />
            </th>
            {columns.map((column) => (
              <th 
                key={column.key}
                className={`px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider ${
                  column.sortable ? 'cursor-pointer hover:bg-gray-100' : ''
                }`}
                onClick={() => column.sortable && onSort(column.key)}
              >
                <div className="flex items-center">
                  {column.label}
                  {column.sortable && <SortIcon column={column.key} />}
                </div>
              </th>
            ))}
            <th className="px-6 py-3 relative">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {data.map((row) => {
            const rowId = getRowId(row);
            const isSelected = selectedRows.has(rowId);
            
            return (
              <tr key={rowId} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap align-top">
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={(checked) => handleSelectRow(rowId, checked as boolean)}
                  />
                </td>
                {columns.map((column) => (
                  <td 
                    key={column.key} 
                    className={`px-6 py-4 align-top ${
                      column.key === 'text_content' || column.key === 'full_text' || column.key === 'transcription' || column.key === 'url_created_transcription' || column.key === 'episode_title_link' || column.key === 'url' || column.key === 'content_posted'
                        ? 'min-w-[60%]' 
                        : column.key === 'thumbnail_url_created'
                        ? 'w-48'
                        : column.key === 'num_likes' || column.key === 'num_comments' || column.key === 'num_shares'
                        ? 'w-16 text-center'
                        : 'whitespace-nowrap'
                    }`}
                  >
                    <div className="text-sm text-gray-900">
                      {formatCellValue(row[column.key], column.key, row)}
                    </div>
                  </td>
                ))}
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium align-top">
                  <div className="flex items-start justify-end space-x-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onEdit(row)}
                      title="View/Edit"
                    >
                      <Eye className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onEdit(row)}
                      title="Edit"
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDelete(row)}
                      title="Delete"
                      className="text-red-600 hover:text-red-900"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
