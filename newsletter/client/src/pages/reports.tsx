import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { FileText, Download, Calendar, Folder } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/queryClient";

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  size?: string;
  webViewLink: string;
  webContentLink?: string;
  thumbnailLink?: string;
}

interface DriveFolder {
  name: string;
  files: DriveFile[];
  folderId: string;
}

export default function Reports() {
  const [activeTab, setActiveTab] = useState("crypto");

  // Fetch crypto folder contents
  const { data: cryptoFolder, isLoading: cryptoLoading, error: cryptoError } = useQuery<DriveFolder>({
    queryKey: ["/api/drive/folder/1_4B_wt3Sr5lkWyToS9vwbnXtLCsSBHQA"],
  });

  // Fetch general folder contents
  const { data: generalFolder, isLoading: generalLoading, error: generalError } = useQuery<DriveFolder>({
    queryKey: ["/api/drive/folder/139FiGPg1QxBi236DT_d8MOqzdjY2vjAH"],
  });

  // Fetch other folder contents
  const { data: otherFolder, isLoading: otherLoading, error: otherError } = useQuery<DriveFolder>({
    queryKey: ["/api/drive/folder/1D9x7E_-FfxyYNs9hGC8P4PML7N5kgftz"],
  });

  const formatFileSize = (bytes?: string) => {
    if (!bytes) return "Unknown size";
    const size = parseInt(bytes);
    if (size === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(size) / Math.log(k));
    return parseFloat((size / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.includes("pdf")) return "📄";
    if (mimeType.includes("document") || mimeType.includes("text")) return "📝";
    if (mimeType.includes("spreadsheet")) return "📊";
    if (mimeType.includes("presentation")) return "📈";
    if (mimeType.includes("image")) return "🖼️";
    if (mimeType.includes("video")) return "🎥";
    return "📁";
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const renderFileCard = (file: DriveFile) => (
    <Card key={file.id} className="hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{getFileIcon(file.mimeType)}</span>
            <div>
              <CardTitle className="text-lg line-clamp-2">{file.name}</CardTitle>
              <CardDescription className="flex items-center gap-2 mt-1">
                <Calendar className="h-3 w-3" />
                {formatDate(file.modifiedTime)}
              </CardDescription>
            </div>
          </div>
          <Badge variant="outline">{formatFileSize(file.size)}</Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open(file.webViewLink, "_blank")}
            className="flex items-center gap-2"
          >
            <FileText className="h-4 w-4" />
            View
          </Button>
          {file.webContentLink && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(file.webContentLink, "_blank")}
              className="flex items-center gap-2"
            >
              <Download className="h-4 w-4" />
              Download
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );

  const renderFolderContent = (folder: DriveFolder | undefined, isLoading: boolean, error: any) => {
    if (isLoading) {
      return (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <Folder className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <p className="text-gray-500">Loading folder contents...</p>
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <Folder className="h-12 w-12 mx-auto text-red-400 mb-4" />
            <p className="text-red-500 mb-2">Error loading folder contents</p>
            <p className="text-sm text-gray-500">
              {error.message || "Please check your Google Drive API credentials"}
            </p>
          </div>
        </div>
      );
    }

    if (!folder || folder.files.length === 0) {
      return (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <Folder className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <p className="text-gray-500">No files found in this folder</p>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">{folder.name}</h2>
            <p className="text-gray-600">{folder.files.length} files</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {folder.files.map(renderFileCard)}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h2 className="text-2xl font-semibold text-gray-900">Reports</h2>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        <div className="p-6">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="crypto">Crypto Reports</TabsTrigger>
          <TabsTrigger value="general">General Reports</TabsTrigger>
          <TabsTrigger value="other">Other</TabsTrigger>
        </TabsList>

        <TabsContent value="crypto" className="mt-6">
          {renderFolderContent(cryptoFolder, cryptoLoading, cryptoError)}
        </TabsContent>

        <TabsContent value="general" className="mt-6">
          {renderFolderContent(generalFolder, generalLoading, generalError)}
        </TabsContent>

        <TabsContent value="other" className="mt-6">
          {renderFolderContent(otherFolder, otherLoading, otherError)}
        </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}