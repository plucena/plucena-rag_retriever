import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface LinkedinConfig {
  id: number;
  name: string;
  url: string;
  topic: string;
  createdat: string;
}

interface YoutubeConfig {
  id: number;
  search_terms: string;
  topic: string;
  createdat: string;
}

interface TweetsConfig {
  id: number;
  tweeter_url: string;
  topic: string;
  createdat: string;
}

interface PodcastsConfig {
  id: number;
  name: string;
  url: string;
  topic: string;
  createdat: string;
}

interface TiktokConfig {
  id: number;
  search_terms: string;
  topic: string;
  createdat: string;
}

export default function DatasourceSettings() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("linkedin");
  const [showAddForm, setShowAddForm] = useState<string | null>(null);
  const [formData, setFormData] = useState<any>({});

  // Fetch real data from API
  const { data: linkedinConfigs = [], isLoading: linkedinLoading } = useQuery<LinkedinConfig[]>({
    queryKey: ["/api/config/linkedin"],
  });

  const { data: youtubeConfigs = [], isLoading: youtubeLoading } = useQuery<YoutubeConfig[]>({
    queryKey: ["/api/config/youtube"],
  });

  const { data: tweetsConfigs = [], isLoading: tweetsLoading } = useQuery<TweetsConfig[]>({
    queryKey: ["/api/config/tweets"],
  });

  const { data: podcastsConfigs = [], isLoading: podcastsLoading } = useQuery<PodcastsConfig[]>({
    queryKey: ["/api/config/podcasts"],
  });

  const { data: tiktokConfigs = [], isLoading: tiktokLoading } = useQuery<TiktokConfig[]>({
    queryKey: ["/api/config/tiktok"],
  });

  // Create mutations
  const createMutation = useMutation({
    mutationFn: async ({ type, data }: { type: string; data: any }) => {
      const response = await apiRequest("POST", `/api/config/${type}`, data);
      return response.json();
    },
    onSuccess: (_, { type }) => {
      queryClient.invalidateQueries({ queryKey: [`/api/config/${type}`] });
      setShowAddForm(null);
      setFormData({});
      toast({
        title: "Configuration Added",
        description: `Successfully added ${type} configuration.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Add Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Delete mutations
  const deleteMutation = useMutation({
    mutationFn: async ({ type, identifier }: { type: string; identifier: string }) => {
      await apiRequest("DELETE", `/api/config/${type}/${encodeURIComponent(identifier)}`);
    },
    onSuccess: (_, { type }) => {
      queryClient.invalidateQueries({ queryKey: [`/api/config/${type}`] });
      toast({
        title: "Configuration Deleted",
        description: `Successfully deleted ${type} configuration.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Delete Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleAdd = (type: string) => {
    setShowAddForm(type);
    setFormData({});
  };

  const handleSubmit = (type: string) => {
    if (!formData.name && !formData.url && !formData.search_terms && !formData.tweeter_url) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    const apiType = type === "twitter" ? "tweets" : type;
    createMutation.mutate({ type: apiType, data: formData });
  };

  const handleDelete = (type: string, config: any) => {
    if (confirm("Are you sure you want to delete this configuration?")) {
      // Use the correct primary key for each table type
      let identifier;
      const apiType = type === "twitter" ? "tweets" : type;
      if (type === "linkedin" || type === "podcasts") {
        identifier = config.name;
      } else if (type === "youtube" || type === "tiktok") {
        identifier = config.search_terms;
      } else if (type === "twitter") {
        identifier = config.tweeter_url;
      }
      deleteMutation.mutate({ type: apiType, identifier });
    }
  };

  const renderAddForm = (type: string) => {
    if (showAddForm !== type) return null;

    return (
      <div className="mb-4 p-4 border rounded-lg bg-gray-50">
        <h3 className="text-lg font-semibold mb-3">Add New {type.charAt(0).toUpperCase() + type.slice(1)} Configuration</h3>
        
        {(type === "linkedin" || type === "podcasts") && (
          <>
            <div className="mb-3">
              <Label htmlFor={`${type}-name`}>Name</Label>
              <Input
                id={`${type}-name`}
                value={formData.name || ""}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Enter configuration name"
              />
            </div>
            <div className="mb-3">
              <Label htmlFor={`${type}-url`}>URL</Label>
              <Input
                id={`${type}-url`}
                value={formData.url || ""}
                onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                placeholder="Enter URL"
              />
            </div>
            <div className="mb-3">
              <Label htmlFor={`${type}-topic`}>Topic</Label>
              <Input
                id={`${type}-topic`}
                value={formData.topic || ""}
                onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                placeholder="Enter topic (optional)"
              />
            </div>
          </>
        )}

        {type === "youtube" && (
          <>
            <div className="mb-3">
              <Label htmlFor="youtube-search">Search Terms</Label>
              <Input
                id="youtube-search"
                value={formData.search_terms || ""}
                onChange={(e) => setFormData({ ...formData, search_terms: e.target.value })}
                placeholder="Enter YouTube search terms"
              />
            </div>
            <div className="mb-3">
              <Label htmlFor="youtube-topic">Topic</Label>
              <Input
                id="youtube-topic"
                value={formData.topic || ""}
                onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                placeholder="Enter topic (optional)"
              />
            </div>
          </>
        )}

        {type === "twitter" && (
          <>
            <div className="mb-3">
              <Label htmlFor="tweets-url">Twitter URL</Label>
              <Input
                id="tweets-url"
                value={formData.tweeter_url || ""}
                onChange={(e) => setFormData({ ...formData, tweeter_url: e.target.value })}
                placeholder="Enter Twitter URL"
              />
            </div>
            <div className="mb-3">
              <Label htmlFor="twitter-topic">Topic</Label>
              <Input
                id="twitter-topic"
                value={formData.topic || ""}
                onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                placeholder="Enter topic (optional)"
              />
            </div>
          </>
        )}

        {type === "tiktok" && (
          <>
            <div className="mb-3">
              <Label htmlFor="tiktok-search">Search Terms</Label>
              <Input
                id="tiktok-search"
                value={formData.search_terms || ""}
                onChange={(e) => setFormData({ ...formData, search_terms: e.target.value })}
                placeholder="Enter TikTok search terms"
              />
            </div>
            <div className="mb-3">
              <Label htmlFor="tiktok-topic">Topic</Label>
              <Input
                id="tiktok-topic"
                value={formData.topic || ""}
                onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                placeholder="Enter topic (optional)"
              />
            </div>
          </>
        )}

        <div className="flex gap-2">
          <Button 
            onClick={() => handleSubmit(type)}
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? "Adding..." : "Add Configuration"}
          </Button>
          <Button 
            variant="outline" 
            onClick={() => setShowAddForm(null)}
          >
            Cancel
          </Button>
        </div>
      </div>
    );
  };

  const renderConfigTable = (
    configs: any[],
    type: string,
    columns: { key: string; label: string }[]
  ) => (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="capitalize">{type} Datasource Configuration</CardTitle>
            <CardDescription>
              Manage {type} data source settings
            </CardDescription>
          </div>
          <Button onClick={() => handleAdd(type)} className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            Add Configuration
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {renderAddForm(type)}
        {configs.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-500">No configurations found</p>
            <p className="text-sm text-gray-400 mt-1">
              Click "Add Configuration" to create your first {type} datasource
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2 font-medium w-12">#</th>
                  {columns.map((column) => (
                    <th key={column.key} className="text-left p-2 font-medium">
                      {column.label}
                    </th>
                  ))}
                  <th className="text-left p-2 font-medium">Created</th>
                  <th className="text-left p-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {configs.map((config, index) => {
                  // Generate unique key based on the primary key for each config type
                  const uniqueKey = type === "linkedin" || type === "podcasts" ? config.name :
                                   type === "youtube" ? config.search_terms :
                                   type === "twitter" ? config.tweeter_url : config.id;
                  return (
                    <tr key={uniqueKey} className="border-b hover:bg-gray-50">
                      <td className="p-2 text-sm font-medium text-gray-600 w-12">
                        {index + 1}
                      </td>
                      {columns.map((column) => (
                        <td key={column.key} className="p-2">
                          {column.key === 'url' || column.key === 'tweeter_url' ? (
                            <span className="text-blue-600 truncate max-w-xs block">
                              {config[column.key]}
                            </span>
                          ) : (
                            config[column.key]
                          )}
                        </td>
                      ))}
                      <td className="p-2 text-sm text-gray-500">
                        {new Date(config.createdat).toLocaleDateString()}
                      </td>
                      <td className="p-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDelete(type, config)}
                          disabled={deleteMutation.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h2 className="text-2xl font-semibold text-gray-900">Manage Trusted Sources</h2>
          </div>
        </div>
        <p className="text-gray-500 text-sm mt-1">
          Configure and manage your data sources for LinkedIn, YouTube, Twitter, TikTok, and Podcasts
        </p>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        <div className="p-6">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="linkedin">LinkedIn</TabsTrigger>
          <TabsTrigger value="youtube">YouTube</TabsTrigger>
          <TabsTrigger value="twitter">Twitter</TabsTrigger>
          <TabsTrigger value="tiktok">TikTok</TabsTrigger>
          <TabsTrigger value="podcasts">Podcasts</TabsTrigger>
        </TabsList>

        <TabsContent value="linkedin" className="mt-6">
          {renderConfigTable(
            linkedinConfigs,
            "linkedin",
            [
              { key: "name", label: "Name" },
              { key: "url", label: "URL" },
              { key: "topic", label: "Topic" },
              { key: "fetch_date", label: "Fetch Date" }
            ]
          )}
        </TabsContent>

        <TabsContent value="youtube" className="mt-6">
          {renderConfigTable(
            youtubeConfigs,
            "youtube",
            [
              { key: "search_terms", label: "Search Terms" },
              { key: "topic", label: "Topic" },
              { key: "fetch_date", label: "Fetch Date" }
            ]
          )}
        </TabsContent>

        <TabsContent value="twitter" className="mt-6">
          {renderConfigTable(
            [...tweetsConfigs].sort((a, b) => a.tweeter_url.localeCompare(b.tweeter_url)),
            "twitter",
            [
              { key: "tweeter_url", label: "Twitter URL" },
              { key: "topic", label: "Topic" },
              { key: "fetch_date", label: "Fetch Date" }
            ]
          )}
        </TabsContent>

        <TabsContent value="tiktok" className="mt-6">
          {renderConfigTable(
            tiktokConfigs,
            "tiktok",
            [
              { key: "search_terms", label: "Search Terms" },
              { key: "topic", label: "Topic" },
              { key: "fetch_date", label: "Fetch Date" }
            ]
          )}
        </TabsContent>

        <TabsContent value="podcasts" className="mt-6">
          {renderConfigTable(
            podcastsConfigs,
            "podcasts",
            [
              { key: "name", label: "Name" },
              { key: "url", label: "URL" },
              { key: "topic", label: "Topic" },
              { key: "fetch_date", label: "Fetch Date" }
            ]
          )}
        </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}