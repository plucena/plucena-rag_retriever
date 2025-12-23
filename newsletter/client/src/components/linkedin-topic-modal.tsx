import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Users, ExternalLink, Bot } from "lucide-react";
import { AskMyBotModal } from "./ask-mybot-modal";

interface LinkedInPost {
  post_urn: string;
  title: string;
  url?: string;
  probability: number;
  summary?: string;
}

interface LinkedInTopic {
  topic_id: number;
  top_keywords: string[];
  related_videos: LinkedInPost[];
}

interface LinkedInTopicModalProps {
  topic: LinkedInTopic | null;
  isOpen: boolean;
  onClose: () => void;
  topicIndex?: number;
}

interface PostData {
  post_urn: string;
  text_content?: string;
  author_name?: string;
  author_profile_url?: string;
  post_url?: string;
  posted_at_iso?: string;
  num_likes?: number;
  num_comments?: number;
  num_shares?: number;
}

export function LinkedInTopicModal({ topic, isOpen, onClose, topicIndex }: LinkedInTopicModalProps) {
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [postDetails, setPostDetails] = useState(new Map<string, PostData>());
  const [askModalOpen, setAskModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const sortedPosts = topic?.related_videos?.sort((a, b) => b.probability - a.probability) || [];
  const keywords = topic?.top_keywords || [];

  const getTopicTitle = () => {
    if (keywords.length > 0) {
      return keywords.join(', ');
    }
    return `Topic ${topicIndex !== undefined ? topicIndex + 1 : topic?.topic_id || 'N/A'}`;
  };

  // Fetch post details from database using post URNs from trending API
  useEffect(() => {
    if (!isOpen || !topic || !topic.related_videos?.length) return;

    const fetchPostSummaries = async () => {
      setLoadingPosts(true);
      setPostDetails(new Map());
      
      // For each post from trending API, use the post URN to get post details
      for (const post of topic.related_videos) {
        try {
          // Use the post URN (now correctly returned by API) to fetch post details
          const response = await fetch(`/api/linkedin/${encodeURIComponent(post.post_urn)}`);

          if (response.ok) {
            const postData = await response.json();
            setPostDetails(prev => new Map(prev).set(post.post_urn, postData));
          }
        } catch (error) {
          console.error(`Failed to fetch details for post ${post.post_urn}:`, error);
        }
      }
      
      setLoadingPosts(false);
    };

    fetchPostSummaries();
  }, [isOpen, topic]);

  const handleAskMyBot = () => {
    const keywordQuery = keywords.length > 0 ? keywords.join(' ') : 'LinkedIn trending topic';
    setSearchQuery(keywordQuery);
    setAskModalOpen(true);
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              {getTopicTitle()}
            </DialogTitle>
            <DialogDescription>
              {topic?.related_videos?.length || 0} related LinkedIn posts
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto space-y-4">
            {/* Keywords display */}
            {keywords.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-gray-700">Related Keywords:</h4>
                <div className="flex flex-wrap gap-1">
                  {keywords.map((keyword, idx) => (
                    <Badge key={idx} variant="outline" className="text-xs">
                      {keyword}
                    </Badge>
                  ))}
                </div>
              </div>
            )}



            {/* Posts list */}
            <div className="space-y-3">
              {loadingPosts ? (
                <div className="flex items-center justify-center py-8">
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm text-muted-foreground">Loading LinkedIn posts...</span>
                  </div>
                </div>
              ) : sortedPosts.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm text-muted-foreground">No LinkedIn posts found for this topic</p>
                </div>
              ) : (
                // Display posts from trending API with database details
                sortedPosts.map((post, idx) => {
                  const postData = postDetails.get(post.post_urn);
                  
                  return (
                    <div
                      key={post.post_urn}
                      className="border rounded-lg p-4 hover:bg-accent/50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-sm font-medium">
                              {postData?.author_name || post.title || `Post ${post.post_urn}`}
                            </span>
                            <Badge variant="secondary" className="text-xs">
                              {(post.probability * 100).toFixed(1)}% match
                            </Badge>
                          </div>
                          
                          <div className="space-y-3">
                            {/* Post Content from Database */}
                            {postData?.text_content ? (
                              <div className="space-y-2">
                                <h5 className="text-xs font-medium text-gray-500 uppercase tracking-wide">Post Content</h5>
                                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                                  {postData.text_content}
                                </p>
                              </div>
                            ) : post.summary ? (
                              <div className="space-y-2">
                                <h5 className="text-xs font-medium text-gray-500 uppercase tracking-wide">Summary</h5>
                                <p className="text-sm text-gray-700">
                                  {post.summary}
                                </p>
                              </div>
                            ) : post.title ? (
                              <div className="space-y-2">
                                <h5 className="text-xs font-medium text-gray-500 uppercase tracking-wide">Title</h5>
                                <p className="text-sm text-gray-700">
                                  {post.title}
                                </p>
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <p className="text-sm text-gray-700">
                                  LinkedIn post from trending analysis
                                </p>
                                <p className="text-xs text-gray-500">
                                  Related to: {keywords.join(', ')}
                                </p>
                              </div>
                            )}
                          </div>
                          
                          {/* Engagement stats */}
                          {(postData?.num_likes || postData?.num_comments || postData?.num_shares) && (
                            <div className="flex gap-4 text-xs text-muted-foreground mt-2">
                              {postData.num_likes && (
                                <span>{postData.num_likes} likes</span>
                              )}
                              {postData.num_comments && (
                                <span>{postData.num_comments} comments</span>
                              )}
                              {postData.num_shares && (
                                <span>{postData.num_shares} shares</span>
                              )}
                            </div>
                          )}
                          
                          {postData?.posted_at_iso && (
                            <p className="text-xs text-muted-foreground mt-2">
                              {new Date(postData.posted_at_iso).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                        
                        <Button
                          variant="outline"
                          size="sm"
                          asChild
                          className="shrink-0"
                        >
                          <a
                            href={postData?.post_url || post.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1"
                          >
                            <ExternalLink className="h-3 w-3" />
                            View Post
                          </a>
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AskMyBotModal
        isOpen={askModalOpen}
        onClose={() => setAskModalOpen(false)}
        initialQuery={searchQuery}
      />
    </>
  );
}