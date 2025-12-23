import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trash2, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type {
  LinkedInConfig,
  TweetsConfig,
  TikTokConfig,
  YouTubeConfig,
  PodcastsConfig,
} from "@shared/schema";

export default function TrustSources() {
  const { toast } = useToast();
  const [showAddForm, setShowAddForm] = useState<string | null>(null);
  const [formData, setFormData] = useState<Record<string, string>>({});

  const { data: linkedinConfigs = [] } = useQuery<LinkedInConfig[]>({
    queryKey: ["/api/linkedin/config"],
  });

  const { data: youtubeConfigs = [] } = useQuery<YouTubeConfig[]>({
    queryKey: ["/api/youtube/config"],
  });

  const { data: tweetsConfigs = [] } = useQuery<TweetsConfig[]>({
    queryKey: ["/api/tweets/config"],
  });

  const { data: podcastsConfigs = [] } = useQuery<PodcastsConfig[]>({
    queryKey: ["/api/podcasts/config"],
  });

  const { data: tiktokConfigs = [] } = useQuery<TikTokConfig[]>({
    queryKey: ["/api/tiktok/config"],
  });

  const createMutation = useMutation({
    mutationFn: async ({ type, data }: { type: string; data: any }) => {
      const response = await apiRequest("POST", `/api/${type}/config`, data);
      return response.json();
    },
    onSuccess: (_, { type }) => {
      queryClient.invalidateQueries({ queryKey: [`/api/${type}/config`] });
      setShowAddForm(null);
      setFormData({});
      toast({
        title: "Configuration Added",
        description: `Successfully added ${type} configuration.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add configuration",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async ({ type, identifier }: { type: string; identifier: string }) => {
      await apiRequest("DELETE", `/api/${type}/config/${encodeURIComponent(identifier)}`);
    },
    onSuccess: (_, { type }) => {
      queryClient.invalidateQueries({ queryKey: [`/api/${type}/config`] });
      toast({
        title: "Configuration Deleted",
        description: `Successfully deleted ${type} configuration.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete configuration",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (type: string) => {
    createMutation.mutate({ type, data: formData });
  };

  const handleDelete = (type: string, identifier: string) => {
    if (confirm("Are you sure you want to delete this configuration?")) {
      deleteMutation.mutate({ type, identifier });
    }
  };

  const renderLinkedInForm = () => (
    <div className="space-y-4" data-testid="form-linkedin">
      <div>
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          data-testid="input-linkedin-name"
          value={formData.name || ""}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="Enter name"
        />
      </div>
      <div>
        <Label htmlFor="url">URL</Label>
        <Input
          id="url"
          data-testid="input-linkedin-url"
          value={formData.url || ""}
          onChange={(e) => setFormData({ ...formData, url: e.target.value })}
          placeholder="Enter LinkedIn URL"
        />
      </div>
      <div>
        <Label htmlFor="topic">Topic (optional)</Label>
        <Input
          id="topic"
          data-testid="input-linkedin-topic"
          value={formData.topic || ""}
          onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
          placeholder="Enter topic"
        />
      </div>
      <Button
        data-testid="button-submit-linkedin"
        onClick={() => handleSubmit("linkedin")}
        disabled={!formData.name || !formData.url}
      >
        Add Configuration
      </Button>
    </div>
  );

  const renderYouTubeForm = () => (
    <div className="space-y-4" data-testid="form-youtube">
      <div>
        <Label htmlFor="searchTerms">Search Terms</Label>
        <Input
          id="searchTerms"
          data-testid="input-youtube-searchterms"
          value={formData.searchTerms || ""}
          onChange={(e) => setFormData({ ...formData, searchTerms: e.target.value })}
          placeholder="Enter search terms"
        />
      </div>
      <div>
        <Label htmlFor="topic">Topic (optional)</Label>
        <Input
          id="topic"
          data-testid="input-youtube-topic"
          value={formData.topic || ""}
          onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
          placeholder="Enter topic"
        />
      </div>
      <Button
        data-testid="button-submit-youtube"
        onClick={() => handleSubmit("youtube")}
        disabled={!formData.searchTerms}
      >
        Add Configuration
      </Button>
    </div>
  );

  const renderTweetsForm = () => (
    <div className="space-y-4" data-testid="form-tweets">
      <div>
        <Label htmlFor="name">Name (optional)</Label>
        <Input
          id="name"
          data-testid="input-tweets-name"
          value={formData.name || ""}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="Enter name"
        />
      </div>
      <div>
        <Label htmlFor="tweeterUrl">Twitter URL</Label>
        <Input
          id="tweeterUrl"
          data-testid="input-tweets-url"
          value={formData.tweeterUrl || ""}
          onChange={(e) => setFormData({ ...formData, tweeterUrl: e.target.value })}
          placeholder="Enter Twitter URL"
        />
      </div>
      <div>
        <Label htmlFor="topic">Topic (optional)</Label>
        <Input
          id="topic"
          data-testid="input-tweets-topic"
          value={formData.topic || ""}
          onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
          placeholder="Enter topic"
        />
      </div>
      <Button
        data-testid="button-submit-tweets"
        onClick={() => handleSubmit("tweets")}
        disabled={!formData.tweeterUrl}
      >
        Add Configuration
      </Button>
    </div>
  );

  const renderTikTokForm = () => (
    <div className="space-y-4" data-testid="form-tiktok">
      <div>
        <Label htmlFor="name">Name (optional)</Label>
        <Input
          id="name"
          data-testid="input-tiktok-name"
          value={formData.name || ""}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="Enter name"
        />
      </div>
      <div>
        <Label htmlFor="searchTerms">Search Terms</Label>
        <Input
          id="searchTerms"
          data-testid="input-tiktok-searchterms"
          value={formData.searchTerms || ""}
          onChange={(e) => setFormData({ ...formData, searchTerms: e.target.value })}
          placeholder="Enter search terms"
        />
      </div>
      <div>
        <Label htmlFor="topic">Topic (optional)</Label>
        <Input
          id="topic"
          data-testid="input-tiktok-topic"
          value={formData.topic || ""}
          onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
          placeholder="Enter topic"
        />
      </div>
      <Button
        data-testid="button-submit-tiktok"
        onClick={() => handleSubmit("tiktok")}
        disabled={!formData.searchTerms}
      >
        Add Configuration
      </Button>
    </div>
  );

  const renderPodcastsForm = () => (
    <div className="space-y-4" data-testid="form-podcasts">
      <div>
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          data-testid="input-podcasts-name"
          value={formData.name || ""}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="Enter name"
        />
      </div>
      <div>
        <Label htmlFor="url">URL</Label>
        <Input
          id="url"
          data-testid="input-podcasts-url"
          value={formData.url || ""}
          onChange={(e) => setFormData({ ...formData, url: e.target.value })}
          placeholder="Enter podcast RSS URL"
        />
      </div>
      <div>
        <Label htmlFor="topic">Topic (optional)</Label>
        <Input
          id="topic"
          data-testid="input-podcasts-topic"
          value={formData.topic || ""}
          onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
          placeholder="Enter topic"
        />
      </div>
      <Button
        data-testid="button-submit-podcasts"
        onClick={() => handleSubmit("podcasts")}
        disabled={!formData.name || !formData.url}
      >
        Add Configuration
      </Button>
    </div>
  );

  return (
    <div className="space-y-6">
      <Tabs defaultValue="linkedin" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="linkedin" data-testid="tab-linkedin">LinkedIn</TabsTrigger>
          <TabsTrigger value="youtube" data-testid="tab-youtube">YouTube</TabsTrigger>
          <TabsTrigger value="tweets" data-testid="tab-tweets">Twitter</TabsTrigger>
          <TabsTrigger value="tiktok" data-testid="tab-tiktok">TikTok</TabsTrigger>
          <TabsTrigger value="podcasts" data-testid="tab-podcasts">Podcasts</TabsTrigger>
        </TabsList>

        <TabsContent value="linkedin" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>LinkedIn Sources</CardTitle>
              <Button
                data-testid="button-add-linkedin"
                onClick={() => {
                  setShowAddForm(showAddForm === "linkedin" ? null : "linkedin");
                  setFormData({});
                }}
                size="sm"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Configuration
              </Button>
            </CardHeader>
            <CardContent>
              {showAddForm === "linkedin" && renderLinkedInForm()}
              
              {linkedinConfigs.length > 0 ? (
                <div className="mt-4">
                  <table className="w-full" data-testid="table-linkedin">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2">Name</th>
                        <th className="text-left py-2">URL</th>
                        <th className="text-left py-2">Topic</th>
                        <th className="text-right py-2">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {linkedinConfigs.map((config) => (
                        <tr key={config.name} className="border-b" data-testid={`row-linkedin-${config.name}`}>
                          <td className="py-2">{config.name}</td>
                          <td className="py-2 text-blue-600 truncate max-w-xs">{config.url}</td>
                          <td className="py-2">{config.topic || "-"}</td>
                          <td className="py-2 text-right">
                            <Button
                              data-testid={`button-delete-linkedin-${config.name}`}
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete("linkedin", config.name)}
                            >
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-gray-500 text-sm mt-4">No LinkedIn configurations yet.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="youtube" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>YouTube Sources</CardTitle>
              <Button
                data-testid="button-add-youtube"
                onClick={() => {
                  setShowAddForm(showAddForm === "youtube" ? null : "youtube");
                  setFormData({});
                }}
                size="sm"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Configuration
              </Button>
            </CardHeader>
            <CardContent>
              {showAddForm === "youtube" && renderYouTubeForm()}
              
              {youtubeConfigs.length > 0 ? (
                <div className="mt-4">
                  <table className="w-full" data-testid="table-youtube">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2">Name</th>
                        <th className="text-left py-2">Search Terms</th>
                        <th className="text-left py-2">Topic</th>
                        <th className="text-right py-2">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {youtubeConfigs.map((config) => (
                        <tr key={config.id} className="border-b" data-testid={`row-youtube-${config.id}`}>
                          <td className="py-2">{config.author || "-"}</td>
                          <td className="py-2">{config.searchTerms || "-"}</td>
                          <td className="py-2">{config.topic || "-"}</td>
                          <td className="py-2 text-right">
                            <Button
                              data-testid={`button-delete-youtube-${config.id}`}
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete("youtube", String(config.id))}
                            >
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-gray-500 text-sm mt-4">No YouTube configurations yet.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tweets" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Twitter Sources</CardTitle>
              <Button
                data-testid="button-add-tweets"
                onClick={() => {
                  setShowAddForm(showAddForm === "tweets" ? null : "tweets");
                  setFormData({});
                }}
                size="sm"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Configuration
              </Button>
            </CardHeader>
            <CardContent>
              {showAddForm === "tweets" && renderTweetsForm()}
              
              {tweetsConfigs.length > 0 ? (
                <div className="mt-4">
                  <table className="w-full" data-testid="table-tweets">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2">Name</th>
                        <th className="text-left py-2">Twitter URL</th>
                        <th className="text-left py-2">Topic</th>
                        <th className="text-right py-2">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tweetsConfigs.map((config) => (
                        <tr key={config.tweeterUrl} className="border-b" data-testid={`row-tweets-${config.tweeterUrl}`}>
                          <td className="py-2">{config.name || "-"}</td>
                          <td className="py-2 text-blue-600 truncate max-w-xs">{config.tweeterUrl}</td>
                          <td className="py-2">{config.topic || "-"}</td>
                          <td className="py-2 text-right">
                            <Button
                              data-testid={`button-delete-tweets-${config.tweeterUrl}`}
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete("tweets", config.tweeterUrl)}
                            >
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-gray-500 text-sm mt-4">No Twitter configurations yet.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tiktok" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>TikTok Sources</CardTitle>
              <Button
                data-testid="button-add-tiktok"
                onClick={() => {
                  setShowAddForm(showAddForm === "tiktok" ? null : "tiktok");
                  setFormData({});
                }}
                size="sm"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Configuration
              </Button>
            </CardHeader>
            <CardContent>
              {showAddForm === "tiktok" && renderTikTokForm()}
              
              {tiktokConfigs.length > 0 ? (
                <div className="mt-4">
                  <table className="w-full" data-testid="table-tiktok">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2">Name</th>
                        <th className="text-left py-2">Search Terms</th>
                        <th className="text-left py-2">Topic</th>
                        <th className="text-right py-2">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tiktokConfigs.map((config, index) => (
                        <tr key={config.searchTerms || index} className="border-b" data-testid={`row-tiktok-${config.searchTerms}`}>
                          <td className="py-2">{config.name || "-"}</td>
                          <td className="py-2">{config.searchTerms || "-"}</td>
                          <td className="py-2">{config.topic || "-"}</td>
                          <td className="py-2 text-right">
                            <Button
                              data-testid={`button-delete-tiktok-${config.searchTerms}`}
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete("tiktok", config.searchTerms || "")}
                            >
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-gray-500 text-sm mt-4">No TikTok configurations yet.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="podcasts" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Podcast Sources</CardTitle>
              <Button
                data-testid="button-add-podcasts"
                onClick={() => {
                  setShowAddForm(showAddForm === "podcasts" ? null : "podcasts");
                  setFormData({});
                }}
                size="sm"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Configuration
              </Button>
            </CardHeader>
            <CardContent>
              {showAddForm === "podcasts" && renderPodcastsForm()}
              
              {podcastsConfigs.length > 0 ? (
                <div className="mt-4">
                  <table className="w-full" data-testid="table-podcasts">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2">Name</th>
                        <th className="text-left py-2">URL</th>
                        <th className="text-left py-2">Topic</th>
                        <th className="text-right py-2">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {podcastsConfigs.map((config) => (
                        <tr key={config.name} className="border-b" data-testid={`row-podcasts-${config.name}`}>
                          <td className="py-2">{config.name}</td>
                          <td className="py-2 text-blue-600 truncate max-w-xs">{config.url}</td>
                          <td className="py-2">{config.topic || "-"}</td>
                          <td className="py-2 text-right">
                            <Button
                              data-testid={`button-delete-podcasts-${config.name}`}
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete("podcasts", config.name)}
                            >
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-gray-500 text-sm mt-4">No podcast configurations yet.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
