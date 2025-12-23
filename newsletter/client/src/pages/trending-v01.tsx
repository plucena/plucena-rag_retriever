import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { TrendingUp, Search, Download, Filter, X, Plus, Trash2, Settings, MessageCircle, Bot } from "lucide-react";
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface TrendingTerm {
  term: string;
  count: number;
  posts?: any[];
  episodes?: any[];
  tweets?: any[];
  transcriptions?: any[];
  tiktokTranscriptions?: any[];
}

interface TrendingTermsData {
  linkedin: TrendingTerm[];
  podcasts: TrendingTerm[];
  tweets: TrendingTerm[];
  transcriptions: TrendingTerm[];
  tiktokTranscriptions: TrendingTerm[];
}

const DEFAULT_EXCLUDED_WORDS = [
  'about', 'this', 'that', 'with', 'like', 'really', 'more', 'have', 'your', 
  'follow', 'just', 'will', 'when', 'what', 'show', 'the', 'and', 'for', 
  'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one', 
  'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'its', 'may', 
  'new', 'now', 'old', 'see', 'two', 'who', 'boy', 'did', 'does', 'let', 
  'put', 'say', 'she', 'too', 'use', 'they', 'from', 'been', 'were', 
  'said', 'each', 'which', 'where', 'some', 'time', 'very', 'than', 
  'only', 'into', 'over', 'think', 'also', 'back', 'after', 'first', 
  'well', 'way', 'even', 'year', 'work', 'such', 'make', 'them', 'these', 
  'many', 'would', 'there', 'could', 'other', 'much', 'want', 'know'
];

export default function TrendsV01Page() {
  const [searchFilter, setSearchFilter] = useState("");
  const [minCount, setMinCount] = useState(1);
  const [excludedWords, setExcludedWords] = useState<string[]>(DEFAULT_EXCLUDED_WORDS);
  const [newWord, setNewWord] = useState("");
  const [bulkWords, setBulkWords] = useState("");
  const [showIgnoreSettings, setShowIgnoreSettings] = useState(false);
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  // Load excluded words from localStorage on component mount
  useEffect(() => {
    const saved = localStorage.getItem('trending-excluded-words');
    if (saved) {
      try {
        setExcludedWords(JSON.parse(saved));
      } catch (error) {
        console.error('Error loading excluded words:', error);
        setExcludedWords(DEFAULT_EXCLUDED_WORDS);
      }
    }
  }, []);

  const { data: trendsData, isLoading, error } = useQuery<TrendingTermsData>({
    queryKey: ['/api/trending-terms', excludedWords],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (excludedWords.length > 0) {
        params.append('excludedWords', JSON.stringify(excludedWords));
      }
      
      const url = `/api/trending-terms${params.toString() ? '?' + params.toString() : ''}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error('Failed to fetch trending terms');
      }
      return response.json();
    },
  });

  // Fetch search results for the selected term
  const { data: searchResults, isLoading: isSearchLoading } = useQuery({
    queryKey: ['/api/search', selectedTerm],
    queryFn: async () => {
      if (!selectedTerm) return null;
      const response = await fetch(`/api/search?query=${encodeURIComponent(selectedTerm)}`);
      if (!response.ok) {
        throw new Error('Failed to fetch search results');
      }
      return response.json();
    },
    enabled: !!selectedTerm && isModalOpen,
  });

  // Save excluded words to localStorage
  const saveExcludedWords = (words: string[]) => {
    localStorage.setItem('trending-excluded-words', JSON.stringify(words));
    setExcludedWords(words);
    
    // Invalidate trending terms cache to refresh with new exclusions
    queryClient.invalidateQueries({ queryKey: ['/api/trending-terms'] });
    
    toast({
      title: "Settings Updated",
      description: "Excluded words have been saved. Trending terms will refresh automatically.",
    });
  };

  const addWord = () => {
    const word = newWord.trim().toLowerCase();
    if (word && !excludedWords.includes(word)) {
      const updatedWords = [...excludedWords, word].sort();
      saveExcludedWords(updatedWords);
      setNewWord("");
    }
  };

  const removeWord = (wordToRemove: string) => {
    const updatedWords = excludedWords.filter(word => word !== wordToRemove);
    saveExcludedWords(updatedWords);
  };

  const addBulkWords = () => {
    const words = bulkWords
      .split(/[,\n\s]+/)
      .map(word => word.trim().toLowerCase())
      .filter(word => word.length > 0 && !excludedWords.includes(word));
    
    if (words.length > 0) {
      const updatedWords = [...excludedWords, ...words].sort();
      saveExcludedWords(updatedWords);
      setBulkWords("");
      
      toast({
        title: "Words Added",
        description: `Added ${words.length} new words to exclusion list.`,
      });
    }
  };

  const resetToDefaults = () => {
    saveExcludedWords(DEFAULT_EXCLUDED_WORDS);
    toast({
      title: "Reset Complete",
      description: "Excluded words reset to default list.",
    });
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      addWord();
    }
  };

  const handleAskMyBot = (term: string) => {
    // Store the search term and prefill message for AskPage
    sessionStorage.setItem('askMyBotSearchTerm', term);
    sessionStorage.setItem('askMyBotPrefill', `What insights can you provide about these search results for "${term}"? What patterns do you see? Summarize the key themes...`);
    
    // Navigate to AskPage
    setLocation('/ask');
  };

  const exportToPDF = async () => {
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0];
    const filename = `Trends V0.1 ${dateStr}.pdf`;
    
    // Create a temporary container for PDF content
    const tempContainer = document.createElement('div');
    tempContainer.style.position = 'absolute';
    tempContainer.style.left = '-9999px';
    tempContainer.style.top = '0';
    tempContainer.style.backgroundColor = '#ffffff';
    tempContainer.style.padding = '20px';
    tempContainer.style.width = '900px';
    tempContainer.style.fontFamily = 'Arial, sans-serif';
    
    // Add title
    const title = document.createElement('h1');
    title.textContent = 'Trends V0.1 Report';
    title.style.fontSize = '24px';
    title.style.fontWeight = 'bold';
    title.style.marginBottom = '10px';
    title.style.color = '#111827';
    title.style.textAlign = 'center';
    
    const subtitle = document.createElement('p');
    subtitle.textContent = `All Trending Terms - ${dateStr}`;
    subtitle.style.fontSize = '14px';
    subtitle.style.color = '#6b7280';
    subtitle.style.marginBottom = '30px';
    subtitle.style.textAlign = 'center';
    
    tempContainer.appendChild(title);
    tempContainer.appendChild(subtitle);
    
    // Get filtered data for PDF
    const allTerms = getAllFilteredTerms();
    
    // Create sections for each data source
    const sources = [
      { key: 'linkedin', title: '💼 LinkedIn Posts', data: trendsData?.linkedin || [] },
      { key: 'podcasts', title: '🎙️ Podcasts', data: trendsData?.podcasts || [] },
      { key: 'tweets', title: '🐦 Tweets', data: trendsData?.tweets || [] },
      { key: 'transcriptions', title: '📺 YouTube Transcriptions', data: trendsData?.transcriptions || [] },
      { key: 'tiktokTranscriptions', title: '🎵 TikTok Transcriptions', data: trendsData?.tiktokTranscriptions || [] }
    ];
    
    sources.forEach(source => {
      const filteredTerms = source.data.filter(term => 
        term.term.toLowerCase().includes(searchFilter.toLowerCase()) && 
        term.count >= minCount
      ).slice(0, 20); // Top 20 for each source
      
      if (filteredTerms.length > 0) {
        const section = document.createElement('div');
        section.style.marginBottom = '25px';
        
        const sectionHeader = document.createElement('h2');
        sectionHeader.textContent = source.title;
        sectionHeader.style.fontSize = '16px';
        sectionHeader.style.fontWeight = 'bold';
        sectionHeader.style.marginBottom = '12px';
        sectionHeader.style.color = '#374151';
        sectionHeader.style.borderBottom = '2px solid #e5e7eb';
        sectionHeader.style.paddingBottom = '5px';
        
        section.appendChild(sectionHeader);
        
        const grid = document.createElement('div');
        grid.style.display = 'grid';
        grid.style.gridTemplateColumns = 'repeat(4, 1fr)';
        grid.style.gap = '8px';
        grid.style.marginBottom = '15px';
        
        filteredTerms.forEach(term => {
          const termCard = document.createElement('div');
          termCard.style.border = '1px solid #e5e7eb';
          termCard.style.padding = '6px';
          termCard.style.borderRadius = '4px';
          termCard.style.backgroundColor = '#f9fafb';
          termCard.style.textAlign = 'center';
          
          const termName = document.createElement('div');
          termName.textContent = term.term;
          termName.style.fontSize = '9px';
          termName.style.fontWeight = 'bold';
          termName.style.marginBottom = '2px';
          
          const termCount = document.createElement('div');
          termCount.textContent = `${term.count}`;
          termCount.style.fontSize = '8px';
          termCount.style.color = '#6b7280';
          
          termCard.appendChild(termName);
          termCard.appendChild(termCount);
          grid.appendChild(termCard);
        });
        
        section.appendChild(grid);
        tempContainer.appendChild(section);
      }
    });
    
    document.body.appendChild(tempContainer);

    try {
      const canvas = await html2canvas(tempContainer, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        width: 900,
        height: tempContainer.scrollHeight
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF();
      
      const imgWidth = 210;
      const pageHeight = 295;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      
      let position = 0;
      
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
      
      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }
      
      pdf.save(filename);
    } catch (error) {
      console.error('Error generating PDF:', error);
    } finally {
      document.body.removeChild(tempContainer);
    }
  };

  const getAllFilteredTerms = () => {
    if (!trendsData) return [];
    
    const allSources = [
      ...trendsData.linkedin.map(t => ({ ...t, source: 'LinkedIn' })),
      ...trendsData.podcasts.map(t => ({ ...t, source: 'Podcasts' })),
      ...trendsData.tweets.map(t => ({ ...t, source: 'Tweets' })),
      ...trendsData.transcriptions.map(t => ({ ...t, source: 'YouTube' })),
      ...trendsData.tiktokTranscriptions.map(t => ({ ...t, source: 'TikTok' }))
    ];
    
    return allSources
      .filter(term => 
        term.term.toLowerCase().includes(searchFilter.toLowerCase()) && 
        term.count >= minCount
      )
      .sort((a, b) => b.count - a.count);
  };

  const getSourceColor = (source: string) => {
    const colors = {
      'LinkedIn': 'bg-blue-100 text-blue-800',
      'Podcasts': 'bg-purple-100 text-purple-800',
      'Tweets': 'bg-sky-100 text-sky-800',
      'YouTube': 'bg-red-100 text-red-800',
      'TikTok': 'bg-pink-100 text-pink-800'
    };
    return colors[source as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  const handleIgnoreTerm = (termToIgnore: string, event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent any parent click events
    
    const lowerTerm = termToIgnore.toLowerCase();
    if (!excludedWords.includes(lowerTerm)) {
      const newExcluded = [...excludedWords, lowerTerm].sort();
      saveExcludedWords(newExcluded);
      
      toast({
        title: "Word Ignored",
        description: `"${termToIgnore}" has been added to the ignore list.`,
      });
    }
  };

  const handleTermClick = (term: string) => {
    setSelectedTerm(term);
    setIsModalOpen(true);
  };

  // Function to highlight search terms in text
  const highlightSearchTerm = (text: string, term: string) => {
    if (!text || !term) return text;
    
    const regex = new RegExp(`(${term})`, 'gi');
    const parts = text.split(regex);
    
    return parts.map((part, index) => 
      regex.test(part) ? (
        <span key={index} className="bg-yellow-200 text-yellow-900 px-1 rounded">
          {part}
        </span>
      ) : part
    );
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center min-h-64">
          <div className="text-lg text-gray-500">Loading trending terms...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center min-h-64">
          <div className="text-lg text-red-500">Failed to load trending terms</div>
        </div>
      </div>
    );
  }

  const allFilteredTerms = getAllFilteredTerms();

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h2 className="text-2xl font-semibold text-gray-900">All Trending Terms</h2>
          </div>
          <div className="flex items-center space-x-2">
            <Button 
              onClick={() => setShowIgnoreSettings(!showIgnoreSettings)} 
              variant="outline" 
              className="flex items-center space-x-2"
            >
              <Settings className="w-4 h-4" />
              <span>Trending Filters</span>
            </Button>
            <Button onClick={exportToPDF} variant="outline" className="flex items-center space-x-2">
              <Download className="w-4 h-4" />
              <span>Export PDF</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        <div className="p-6 space-y-6">

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <label className="text-sm font-medium mb-2 block">Search terms</label>
              <div className="relative">
                <Input
                  placeholder="Filter by term..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="pl-10"
                />
                <Search className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
                {searchFilter && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute right-1 top-1 h-8 w-8 p-0"
                    onClick={() => setSearchFilter('')}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Min count</label>
              <Input
                type="number"
                min="1"
                value={minCount}
                onChange={(e) => setMinCount(parseInt(e.target.value) || 1)}
                className="w-24"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Trending Filters */}
      {showIgnoreSettings && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="w-5 h-5" />
              Ignored Words Management
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              {/* Add Single Word */}
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Add Single Word</label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Enter word to ignore..."
                      value={newWord}
                      onChange={(e) => setNewWord(e.target.value)}
                      onKeyPress={handleKeyPress}
                    />
                    <Button onClick={addWord} disabled={!newWord.trim()}>
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>

              {/* Add Multiple Words */}
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Add Multiple Words</label>
                  <Textarea
                    placeholder="Enter words separated by commas, spaces, or new lines..."
                    value={bulkWords}
                    onChange={(e) => setBulkWords(e.target.value)}
                    rows={3}
                  />
                  <Button 
                    onClick={addBulkWords} 
                    disabled={!bulkWords.trim()}
                    className="mt-2 w-full"
                  >
                    Add Words
                  </Button>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 pt-4 border-t">
              <Button 
                onClick={resetToDefaults} 
                variant="outline"
                className="flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Reset to Defaults
              </Button>
              <div className="ml-auto text-sm text-gray-500">
                Total ignored words: {excludedWords.length}
              </div>
            </div>

            {/* Current Excluded Words */}
            <div>
              <label className="text-sm font-medium mb-3 block">
                Currently Ignored Words ({excludedWords.length})
              </label>
              <div className="max-h-48 overflow-y-auto border rounded-lg p-3 bg-gray-50">
                <div className="flex flex-wrap gap-2">
                  {excludedWords.map((word) => (
                    <Badge 
                      key={word} 
                      variant="secondary" 
                      className="flex items-center gap-1 px-2 py-1"
                    >
                      {word}
                      <button
                        onClick={() => removeWord(word)}
                        className="ml-1 hover:text-red-500 transition-colors"
                        aria-label={`Remove ${word}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
                
                {excludedWords.length === 0 && (
                  <p className="text-gray-500 text-center py-4">
                    No words ignored. Add words above to filter them from trending analysis.
                  </p>
                )}
              </div>
            </div>

            <div className="bg-blue-50 p-4 rounded-lg">
              <h3 className="font-medium text-blue-900 mb-2">How it works</h3>
              <ul className="text-sm text-blue-700 space-y-1">
                <li>• Words in this list will be filtered out from trending analysis</li>
                <li>• Changes are saved automatically and will affect future trend calculations</li>
                <li>• Words are case-insensitive and automatically converted to lowercase</li>
                <li>• The trending terms will refresh automatically when you make changes</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results Summary */}
      <div className="flex items-center gap-4">
        <span className="text-sm text-gray-600">
          Showing {allFilteredTerms.length} trending terms
        </span>
        {(searchFilter || minCount > 1) && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSearchFilter('');
              setMinCount(1);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* All Terms Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {allFilteredTerms.map((term, index) => (
          <Card 
            key={`${term.source}-${term.term}-${index}`} 
            className="hover:shadow-md transition-shadow group cursor-pointer"
            onClick={() => handleTermClick(term.term)}
          >
            <CardContent className="p-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium text-sm truncate flex-1 mr-2">{term.term}</h3>
                  <div className="flex items-center gap-2">
                    <Badge className={`text-xs ${getSourceColor(term.source)}`}>
                      {term.source}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      {term.count}
                    </Badge>
                    <button
                      onClick={(e) => handleIgnoreTerm(term.term, e)}
                      className="p-1 hover:bg-red-100 rounded-full transition-colors"
                      title={`Ignore "${term.term}"`}
                      disabled={excludedWords.includes(term.term.toLowerCase())}
                    >
                      <X className="w-3 h-3 text-red-500 hover:text-red-700" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTermClick(term.term);
                      }}
                      className="h-6 px-2 text-xs"
                    >
                      <Search className="w-3 h-3 mr-1" />
                      Search
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAskMyBot(term.term);
                      }}
                      className="h-6 px-2 text-xs"
                    >
                      <Bot className="w-3 h-3 mr-1" />
                      Ask MyBot
                    </Button>
                  </div>
                  {excludedWords.includes(term.term.toLowerCase()) && (
                    <span className="text-xs text-gray-500 italic">Already ignored</span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {allFilteredTerms.length === 0 && (
        <div className="text-center py-12">
          <TrendingUp className="w-12 h-12 mx-auto text-gray-400 mb-4" />
          <p className="text-gray-500">No trending terms found matching your filters</p>
        </div>
      )}

      {/* Search Results Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Search className="w-5 h-5" />
                Search Results for "{selectedTerm}"
              </div>
              <Button
                onClick={() => selectedTerm && handleAskMyBot(selectedTerm)}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white"
                size="sm"
              >
                <Bot className="w-4 h-4" />
                Ask MyBot
              </Button>
            </DialogTitle>
          </DialogHeader>
          
          <ScrollArea className="h-[60vh] pr-4">
            {isSearchLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                <span className="ml-2">Searching...</span>
              </div>
            ) : searchResults ? (
              <div className="space-y-6">
                {/* LinkedIn Results */}
                {searchResults.linkedin && searchResults.linkedin.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                      <Badge className="bg-blue-100 text-blue-800">LinkedIn</Badge>
                      <span className="text-sm text-gray-500">({searchResults.linkedin.length} results)</span>
                    </h3>
                    <div className="space-y-3">
                      {searchResults.linkedin.slice(0, 5).map((post: any, index: number) => (
                        <Card key={index} className="p-4">
                          <div className="space-y-2">
                            <div className="flex items-start justify-between">
                              <h4 className="font-medium text-sm">{post.author_name || 'Unknown Author'}</h4>
                              <Badge variant="outline" className="text-xs">
                                {post.like_count || 0} likes
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600 line-clamp-3">
                              {highlightSearchTerm(post.text_content || post.content || 'No content available', selectedTerm || '')}
                            </p>
                            {post.url && (
                              <a 
                                href={post.url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:underline text-xs"
                              >
                                View on LinkedIn
                              </a>
                            )}
                          </div>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {/* Podcast Results */}
                {searchResults.podcasts && searchResults.podcasts.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                      <Badge className="bg-purple-100 text-purple-800">Podcasts</Badge>
                      <span className="text-sm text-gray-500">({searchResults.podcasts.length} results)</span>
                    </h3>
                    <div className="space-y-3">
                      {searchResults.podcasts.slice(0, 5).map((episode: any, index: number) => (
                        <Card key={index} className="p-4">
                          <div className="space-y-2">
                            <h4 className="font-medium text-sm">{episode.episode_title}</h4>
                            <p className="text-sm text-gray-600 line-clamp-3">
                              {highlightSearchTerm(episode.episode_summary || 'No summary available', selectedTerm || '')}
                            </p>
                            {episode.episode_url && (
                              <a 
                                href={episode.episode_url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-purple-600 hover:underline text-xs"
                              >
                                Listen to Episode
                              </a>
                            )}
                          </div>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tweet Results */}
                {searchResults.tweets && searchResults.tweets.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                      <Badge className="bg-sky-100 text-sky-800">Tweets</Badge>
                      <span className="text-sm text-gray-500">({searchResults.tweets.length} results)</span>
                    </h3>
                    <div className="space-y-3">
                      {searchResults.tweets.slice(0, 5).map((tweet: any, index: number) => (
                        <Card key={index} className="p-4">
                          <div className="space-y-2">
                            <div className="flex items-start justify-between">
                              <h4 className="font-medium text-sm">@{tweet.username || 'unknown'}</h4>
                              <Badge variant="outline" className="text-xs">
                                {tweet.retweet_count || 0} retweets
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600">
                              {highlightSearchTerm(tweet.full_text || tweet.text || 'No content available', selectedTerm || '')}
                            </p>
                          </div>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {/* YouTube Transcription Results */}
                {searchResults.transcriptions && searchResults.transcriptions.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                      <Badge className="bg-red-100 text-red-800">YouTube</Badge>
                      <span className="text-sm text-gray-500">({searchResults.transcriptions.length} results)</span>
                    </h3>
                    <div className="space-y-3">
                      {searchResults.transcriptions.slice(0, 5).map((video: any, index: number) => (
                        <Card key={index} className="p-4">
                          <div className="space-y-2">
                            <h4 className="font-medium text-sm">{video.videoid}</h4>
                            <p className="text-sm text-gray-600 line-clamp-3">
                              {highlightSearchTerm(video.transcription || 'No transcription available', selectedTerm || '')}
                            </p>
                            {video.url && (
                              <a 
                                href={video.url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-red-600 hover:underline text-xs"
                              >
                                Watch on YouTube
                              </a>
                            )}
                          </div>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {/* TikTok Results */}
                {searchResults.tiktokTranscriptions && searchResults.tiktokTranscriptions.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                      <Badge className="bg-pink-100 text-pink-800">TikTok</Badge>
                      <span className="text-sm text-gray-500">({searchResults.tiktokTranscriptions.length} results)</span>
                    </h3>
                    <div className="space-y-3">
                      {searchResults.tiktokTranscriptions.slice(0, 5).map((video: any, index: number) => (
                        <Card key={index} className="p-4">
                          <div className="space-y-2">
                            <h4 className="font-medium text-sm">{video.title || 'Untitled Video'}</h4>
                            <p className="text-sm text-gray-600 line-clamp-3">
                              {highlightSearchTerm(video.transcription || video.description || 'No content available', selectedTerm || '')}
                            </p>
                            {video.videourl && (
                              <a 
                                href={video.videourl} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-pink-600 hover:underline text-xs"
                              >
                                Watch on TikTok
                              </a>
                            )}
                          </div>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {/* No Results */}
                {(!searchResults.linkedin || searchResults.linkedin.length === 0) &&
                 (!searchResults.podcasts || searchResults.podcasts.length === 0) &&
                 (!searchResults.tweets || searchResults.tweets.length === 0) &&
                 (!searchResults.transcriptions || searchResults.transcriptions.length === 0) &&
                 (!searchResults.tiktokTranscriptions || searchResults.tiktokTranscriptions.length === 0) && (
                  <div className="text-center py-8">
                    <Search className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <p className="text-gray-500">No content found containing "{selectedTerm}"</p>
                  </div>
                )}
              </div>
            ) : null}
          </ScrollArea>
        </DialogContent>
      </Dialog>
        </div>
      </div>
    </div>
  );
}