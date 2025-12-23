import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Download, FileText, Database, Code } from "lucide-react";

export default function Export() {
  const { toast } = useToast();
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState({
    linkedin: true,
    twitter: true,
    tiktok: false,
    youtube: false,
    podcasts: false,
  });

  const handleExport = (format: string) => {
    const selectedPlatformsList = Object.entries(selectedPlatforms)
      .filter(([_, selected]) => selected)
      .map(([platform, _]) => platform);

    toast({
      title: "Export Started",
      description: `Exporting data in ${format.toUpperCase()} format for ${selectedPlatformsList.join(", ")}`,
    });

    // TODO: Implement actual export functionality
  };

  const exportOptions = [
    {
      format: "csv",
      title: "CSV Export",
      description: "Export data as comma-separated values",
      icon: FileText,
      color: "text-green-600",
      bgColor: "bg-green-100",
    },
    {
      format: "json",
      title: "JSON Export", 
      description: "Export data as JSON format",
      icon: Code,
      color: "text-orange-600",
      bgColor: "bg-orange-100",
    },
    {
      format: "sql",
      title: "SQL Dump",
      description: "Export as PostgreSQL dump",
      icon: Database,
      color: "text-blue-600",
      bgColor: "bg-blue-100",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {exportOptions.map((option) => (
          <Card 
            key={option.format}
            className="hover:border-primary transition-colors cursor-pointer"
          >
            <CardContent className="pt-6">
              <div className="text-center">
                <div className={`w-12 h-12 ${option.bgColor} rounded-lg flex items-center justify-center mx-auto mb-3`}>
                  <option.icon className={`w-6 h-6 ${option.color}`} />
                </div>
                <h4 className="font-semibold text-gray-800 mb-2">{option.title}</h4>
                <p className="text-sm text-gray-600 mb-4">{option.description}</p>
                <Button 
                  onClick={() => handleExport(option.format)}
                  className="w-full"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export {option.format.toUpperCase()}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Export Options</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <Label htmlFor="start-date">Date Range</Label>
                <div className="flex space-x-2 mt-2">
                  <Input
                    id="start-date"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                  <span className="flex items-center text-gray-500">to</span>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <Label>Platforms</Label>
                <div className="space-y-3 mt-2">
                  {Object.entries(selectedPlatforms).map(([platform, selected]) => (
                    <div key={platform} className="flex items-center space-x-2">
                      <Checkbox
                        id={platform}
                        checked={selected}
                        onCheckedChange={(checked) =>
                          setSelectedPlatforms({
                            ...selectedPlatforms,
                            [platform]: checked as boolean,
                          })
                        }
                      />
                      <Label htmlFor={platform} className="capitalize">
                        {platform}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
