import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Settings, Plus, X, RotateCcw, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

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

export default function TrendingSettings() {
  const [newWord, setNewWord] = useState("");
  const [bulkWords, setBulkWords] = useState("");
  const [excludedWords, setExcludedWords] = useState<string[]>(DEFAULT_EXCLUDED_WORDS);
  const { toast } = useToast();
  const queryClient = useQueryClient();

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
      description: "Excluded words have been reset to default list.",
    });
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      addWord();
    }
  };

  return (
    <div className="space-y-6 ml-[20px] mr-[20px] mt-[20px] mb-[20px]">
      <div className="flex items-center gap-2">
        <Settings className="w-6 h-6 text-blue-600" />
        <h1 className="text-2xl font-bold">Trending Terms Settings</h1>
      </div>
      <p className="text-gray-600">
        Manage the words that should be excluded from trending analysis. Common words, 
        articles, and other non-meaningful terms can be filtered out to show more relevant trends.
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        {/* Add Single Word */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5" />
              Add Word
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="Enter word to exclude..."
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                onKeyPress={handleKeyPress}
              />
              <Button onClick={addWord} disabled={!newWord.trim()}>
                Add
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Add Multiple Words */}
        <Card>
          <CardHeader>
            <CardTitle>Add Multiple Words</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="bulk-words">Words (separated by commas, spaces, or new lines)</Label>
              <Textarea
                id="bulk-words"
                placeholder="word1, word2, word3&#10;or one word per line"
                value={bulkWords}
                onChange={(e) => setBulkWords(e.target.value)}
                className="mt-2"
                rows={4}
              />
            </div>
            <Button onClick={addBulkWords} disabled={!bulkWords.trim()}>
              Add All Words
            </Button>
          </CardContent>
        </Card>
      </div>
      {/* Current Excluded Words */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Excluded Words ({excludedWords.length})</span>
            <Button variant="outline" size="sm" onClick={resetToDefaults}>
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset to Defaults
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {excludedWords.map((word) => (
              <Badge
                key={word}
                variant="secondary"
                className="flex items-center gap-1 px-3 py-1"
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
            <p className="text-gray-500 text-center py-8">
              No words excluded. Add words above to filter them from trending analysis.
            </p>
          )}
        </CardContent>
      </Card>
      <Separator />
      <div className="bg-blue-50 p-4 rounded-lg">
        <h3 className="font-medium text-blue-900 mb-2">How it works</h3>
        <ul className="text-sm text-blue-700 space-y-1">
          <li>• Words in this list will be filtered out from trending analysis</li>
          <li>• Changes are saved automatically and will affect future trend calculations</li>
          <li>• Words are case-insensitive and automatically converted to lowercase</li>
          <li>• The trending terms page will refresh automatically when you make changes</li>
        </ul>
      </div>
    </div>
  );
}