import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import DataTable from "@/components/tables/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Filter } from "lucide-react";

export default function LinkedIn() {
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const { data, isLoading } = useQuery({
    queryKey: ["/api/linkedin/posts", { 
      limit: itemsPerPage, 
      offset: (currentPage - 1) * itemsPerPage, 
      search 
    }],
  });

  const columns = [
    {
      key: "authorName",
      label: "Author",
      render: (post: any) => (
        <div className="flex items-center">
          <div className="w-10 h-10 bg-gray-300 rounded-full flex items-center justify-center mr-3">
            <i className="fas fa-user text-gray-600"></i>
          </div>
          <div>
            <p className="font-medium text-gray-900">{post.authorName || "Unknown"}</p>
            <p className="text-sm text-gray-500">{post.authorType || "N/A"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "textContent",
      label: "Content",
      render: (post: any) => (
        <p className="text-sm text-gray-900 line-clamp-2">
          {post.textContent || "No content available"}
        </p>
      ),
    },
    {
      key: "engagement",
      label: "Engagement",
      render: (post: any) => (
        <div className="flex space-x-4 text-sm text-gray-600">
          <span>
            <i className="fas fa-heart mr-1"></i>
            {post.numLikes || 0}
          </span>
          <span>
            <i className="fas fa-comment mr-1"></i>
            {post.numComments || 0}
          </span>
          <span>
            <i className="fas fa-share mr-1"></i>
            {post.numShares || 0}
          </span>
        </div>
      ),
    },
    {
      key: "createdAt",
      label: "Posted",
      render: (post: any) => (
        <span className="text-sm text-gray-500">
          {post.createdAt 
            ? new Date(post.createdAt).toLocaleDateString()
            : "Unknown"
          }
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-gray-800">LinkedIn Posts</h2>
          <p className="text-sm text-gray-600 mt-1">
            Manage your LinkedIn post data
          </p>
        </div>

      </div>

      <div className="flex items-center space-x-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search posts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button variant="outline">
          <Filter className="w-4 h-4 mr-2" />
          Filter
        </Button>
      </div>

      <DataTable
        data={data?.posts || []}
        columns={columns}
        isLoading={isLoading}
        total={data?.total || 0}
        currentPage={currentPage}
        itemsPerPage={itemsPerPage}
        onPageChange={setCurrentPage}
        platform="linkedin"
      />


    </div>
  );
}
