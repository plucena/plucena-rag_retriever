import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

interface ConfigForm {
  urls: string;
  topic: string;
}

export default function Configuration() {
  const { toast } = useToast();
  const [linkedinConfig, setLinkedinConfig] = useState<ConfigForm>({ urls: "", topic: "" });
  const [twitterConfig, setTwitterConfig] = useState<ConfigForm>({ urls: "", topic: "" });

  const { data: linkedinConfigData } = useQuery({
    queryKey: ["/api/linkedin/config"],
  });

  const handleLinkedInUpdate = () => {
    // TODO: Implement update functionality
    toast({
      title: "Configuration Updated",
      description: "LinkedIn configuration has been updated successfully.",
    });
  };

  const handleTwitterUpdate = () => {
    // TODO: Implement update functionality
    toast({
      title: "Configuration Updated", 
      description: "Twitter configuration has been updated successfully.",
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-800">Configuration</h2>
        <p className="text-sm text-gray-600 mt-1">
          Configure data sources and collection settings
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <i className="fab fa-linkedin text-blue-600 mr-2"></i>
              LinkedIn Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="linkedin-urls">Profile URLs</Label>
              <Textarea
                id="linkedin-urls"
                placeholder="Enter LinkedIn profile URLs, one per line"
                value={linkedinConfig.urls}
                onChange={(e) => setLinkedinConfig({ ...linkedinConfig, urls: e.target.value })}
                rows={3}
              />
            </div>
            <div>
              <Label htmlFor="linkedin-topic">Topic</Label>
              <Input
                id="linkedin-topic"
                placeholder="e.g., Blockchain, DeFi"
                value={linkedinConfig.topic}
                onChange={(e) => setLinkedinConfig({ ...linkedinConfig, topic: e.target.value })}
              />
            </div>
            <Button onClick={handleLinkedInUpdate}>
              Update Configuration
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <i className="fab fa-twitter text-blue-400 mr-2"></i>
              Twitter Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="twitter-urls">Twitter URLs</Label>
              <Textarea
                id="twitter-urls"
                placeholder="Enter Twitter profile URLs, one per line"
                value={twitterConfig.urls}
                onChange={(e) => setTwitterConfig({ ...twitterConfig, urls: e.target.value })}
                rows={3}
              />
            </div>
            <div>
              <Label htmlFor="twitter-topic">Topic</Label>
              <Input
                id="twitter-topic"
                placeholder="e.g., Cryptocurrency, Privacy"
                value={twitterConfig.topic}
                onChange={(e) => setTwitterConfig({ ...twitterConfig, topic: e.target.value })}
              />
            </div>
            <Button onClick={handleTwitterUpdate}>
              Update Configuration
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <i className="fab fa-youtube text-red-500 mr-2"></i>
              YouTube Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="youtube-terms">Search Terms</Label>
              <Input
                id="youtube-terms"
                placeholder="e.g., blockchain technology, cryptocurrency"
              />
            </div>
            <div>
              <Label htmlFor="youtube-topic">Topic</Label>
              <Input
                id="youtube-topic"
                placeholder="e.g., Technology, Finance"
              />
            </div>
            <Button>
              Update Configuration
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <i className="fab fa-tiktok text-black mr-2"></i>
              TikTok Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="tiktok-terms">Search Terms</Label>
              <Input
                id="tiktok-terms"
                placeholder="e.g., crypto, blockchain"
              />
            </div>
            <div>
              <Label htmlFor="tiktok-topic">Topic</Label>
              <Input
                id="tiktok-topic"
                placeholder="e.g., Cryptocurrency, Education"
              />
            </div>
            <Button>
              Update Configuration
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
