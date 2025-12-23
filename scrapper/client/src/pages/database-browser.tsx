import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Database, Play, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function DatabaseBrowser() {
  const { toast } = useToast();
  const [sqlQuery, setSqlQuery] = useState("");
  const [queryResult, setQueryResult] = useState<any>(null);
  const [isExecuting, setIsExecuting] = useState(false);

  const { data: tables } = useQuery({
    queryKey: ["/api/database/tables"],
    queryFn: async () => {
      const response = await fetch("/api/database/tables");
      return response.json();
    }
  });

  const executeQuery = async () => {
    if (!sqlQuery.trim()) return;
    
    setIsExecuting(true);
    try {
      const response = await fetch("/api/database/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: sqlQuery })
      });
      
      const result = await response.json();
      setQueryResult(result);
      
      if (response.ok) {
        toast({
          title: "Query Executed",
          description: "SQL query executed successfully"
        });
      } else {
        toast({
          title: "Query Failed",
          description: result.error || "Failed to execute query",
          variant: "destructive"
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to execute query",
        variant: "destructive"
      });
    } finally {
      setIsExecuting(false);
    }
  };

  const sampleQueries = [
    {
      name: "Show all tables",
      query: "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;",
      category: "Schema"
    },
    {
      name: "Table structure",
      query: "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'linkedin' ORDER BY ordinal_position;",
      category: "Schema"
    },
    {
      name: "LinkedIn posts count",
      query: "SELECT COUNT(*) as total_posts FROM linkedin;",
      category: "Analytics"
    },
    {
      name: "Recent LinkedIn posts",
      query: "SELECT author_name, text_content, num_likes, num_comments, created_at FROM linkedin ORDER BY created_at DESC LIMIT 5;",
      category: "Data"
    },
    {
      name: "Platform statistics",
      query: "SELECT 'LinkedIn' as platform, COUNT(*) as count FROM linkedin UNION ALL SELECT 'Tweets', COUNT(*) FROM tweets UNION ALL SELECT 'YouTube', COUNT(*) FROM youtube_videos UNION ALL SELECT 'TikTok', COUNT(*) FROM tiktok_videos UNION ALL SELECT 'Podcasts', COUNT(*) FROM podcast_data;",
      category: "Analytics"
    },
    {
      name: "Top engaged LinkedIn posts",
      query: "SELECT author_name, SUBSTRING(text_content, 1, 100) as content_preview, (num_likes + num_comments + num_shares) as total_engagement FROM linkedin ORDER BY total_engagement DESC LIMIT 5;",
      category: "Analytics"
    },
    {
      name: "Insert new LinkedIn post",
      query: "INSERT INTO linkedin (post_urn, author_name, text_content, num_likes, num_comments, num_shares) VALUES ('new-post-123', 'Your Name', 'Sample post content', 0, 0, 0);",
      category: "Modify"
    },
    {
      name: "Update post engagement",
      query: "UPDATE linkedin SET num_likes = num_likes + 1 WHERE post_urn = 'your-post-urn-here';",
      category: "Modify"
    }
  ];

  const copyConnectionInfo = () => {
    const info = `DBeaver Connection Options:

OPTION 1 - With SSL:
Host: ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech
Port: 5432
Database: neondb
Username: neondb_owner
Password: npg_adEVu6O3sIoG
SSL Mode: require

OPTION 2 - Without SSL (if having connection issues):
Host: ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech
Port: 5432
Database: neondb
Username: neondb_owner
Password: npg_adEVu6O3sIoG
SSL Mode: disable
URL Parameters: sslmode=disable

CONNECTION URL (no SSL):
postgresql://neondb_owner:npg_adEVu6O3sIoG@ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech/neondb?sslmode=disable`;
    
    navigator.clipboard.writeText(info);
    toast({
      title: "Copied",
      description: "Connection information with SSL options copied to clipboard"
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button onClick={copyConnectionInfo} variant="outline">
          <Copy className="w-4 h-4 mr-2" />
          Copy Connection Info
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Database Info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Database className="w-5 h-5 mr-2" />
              Database Info
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div>
                <Badge variant="secondary" className="mb-2">Connected</Badge>
                <p className="text-sm text-gray-600">Neon PostgreSQL 16.9</p>
              </div>
              <div className="space-y-2">
                <p className="text-sm"><strong>Host:</strong> ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech</p>
                <p className="text-sm"><strong>Database:</strong> neondb</p>
                <p className="text-sm"><strong>User:</strong> neondb_owner</p>
                <p className="text-sm"><strong>SSL:</strong> Optional (disabled for external connections)</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Sample Queries */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>SQL Commands & Sample Queries</CardTitle>
            <p className="text-sm text-gray-600">Click any query to load it into the editor, then execute</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {['Schema', 'Analytics', 'Data', 'Modify'].map(category => (
                <div key={category}>
                  <h4 className="font-medium text-sm text-gray-700 mb-2">{category}</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {sampleQueries.filter(q => q.category === category).map((sample, index) => (
                      <button
                        key={`${category}-${index}`}
                        type="button"
                        onClick={async (e) => {
                          e.preventDefault();
                          console.log('Button clicked:', sample.name);
                          setSqlQuery(sample.query);
                          
                          // Auto-execute the query
                          setIsExecuting(true);
                          try {
                            const response = await fetch("/api/database/query", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ query: sample.query })
                            });
                            
                            const result = await response.json();
                            console.log('Query result:', result);
                            setQueryResult(result);
                            
                            if (response.ok) {
                              toast({
                                title: "Query Executed",
                                description: `${sample.name} - Found ${result.rows?.length || 0} results`
                              });
                            } else {
                              toast({
                                title: "Query Failed",
                                description: result.error || "Failed to execute query",
                                variant: "destructive"
                              });
                            }
                          } catch (error) {
                            toast({
                              title: "Error",
                              description: "Failed to execute query",
                              variant: "destructive"
                            });
                          } finally {
                            setIsExecuting(false);
                          }
                        }}
                        className="w-full text-left p-3 border border-gray-200 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <div>
                          <p className="font-medium text-sm">{sample.name}</p>
                          <p className="text-xs text-gray-500 mt-1 truncate">
                            {sample.query.substring(0, 45)}...
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* SQL Query Editor */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>SQL Command Executor</span>
            <Badge variant="secondary">Live Database</Badge>
          </CardTitle>
          <p className="text-sm text-gray-600">
            Execute any SQL command: SELECT, INSERT, UPDATE, CREATE TABLE, etc.
          </p>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">SQL Command:</label>
              <Textarea
                placeholder="Enter your SQL command here... (e.g., SELECT * FROM linkedin; or INSERT INTO linkedin...)"
                value={sqlQuery}
                onChange={(e) => setSqlQuery(e.target.value)}
                rows={8}
                className="font-mono text-sm"
              />
              <div className="text-xs text-gray-500">
                Current query length: {sqlQuery.length} characters
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button onClick={executeQuery} disabled={isExecuting || !sqlQuery.trim()}>
                <Play className="w-4 h-4 mr-2" />
                {isExecuting ? "Executing..." : "Execute SQL Command"}
              </Button>
              <Button 
                variant="outline" 
                onClick={() => {
                  setSqlQuery("");
                  setQueryResult(null);
                }}
                disabled={isExecuting}
              >
                Clear
              </Button>
              <Button
                variant="outline"
                onClick={() => setSqlQuery("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;")}
              >
                Quick Test
              </Button>
            </div>
            <div className="text-xs text-gray-500">
              <strong>Available commands:</strong> SELECT, INSERT, UPDATE, CREATE, ALTER, DROP (with restrictions)
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Query Results */}
      <Card>
        <CardHeader>
          <CardTitle>Query Results</CardTitle>
          <p className="text-sm text-gray-600">
            {queryResult ? `Showing results (${queryResult.rows?.length || 0} rows)` : 'No query executed yet'}
          </p>
        </CardHeader>
        <CardContent>
          {!queryResult ? (
            <div className="text-center py-8 text-gray-500">
              <p>Click any sample query above to see results here</p>
            </div>
          ) : queryResult.error ? (
            <div className="bg-red-50 border border-red-200 rounded p-4">
              <p className="text-red-700 font-medium">Error:</p>
              <p className="text-red-600">{queryResult.error}</p>
            </div>
          ) : queryResult.rows && queryResult.rows.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {queryResult.fields?.map((field: any, index: number) => (
                      <TableHead key={index} className="font-semibold">{field.name}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {queryResult.rows.map((row: any, index: number) => (
                    <TableRow key={index}>
                      {Object.values(row).map((value: any, cellIndex: number) => (
                        <TableCell key={cellIndex}>
                          {value === null ? (
                            <span className="text-gray-400 italic">NULL</span>
                          ) : typeof value === 'object' ? (
                            <pre className="text-xs">{JSON.stringify(value, null, 2)}</pre>
                          ) : (
                            <span className="text-sm">{String(value)}</span>
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="mt-4 text-sm text-gray-600 bg-gray-50 p-2 rounded">
                ✓ {queryResult.rows.length} row(s) returned
              </div>
            </div>
          ) : (
            <div className="bg-green-50 border border-green-200 rounded p-4">
              <p className="text-green-700">Query executed successfully</p>
              <p className="text-green-600">No rows returned</p>
              {queryResult.rowCount !== undefined && (
                <p className="text-green-600">{queryResult.rowCount} row(s) affected</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}