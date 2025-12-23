import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Database } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ConnectionModalProps {
  onConnect: () => void;
}

export default function ConnectionModal({ onConnect }: ConnectionModalProps) {
  const { toast } = useToast();
  const [connectionData, setConnectionData] = useState({
    host: "localhost",
    database: "social_media_db",
    username: "postgres",
    password: "y@ru2025",
  });

  const handleConnect = () => {
    // Simulate connection process
    toast({
      title: "Database Connected",
      description: "Successfully connected to PostgreSQL database",
    });
    onConnect();
  };

  return (
    <Dialog open={true}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="text-center mb-6">
            <Database className="mx-auto text-4xl text-primary mb-4" size={48} />
            <DialogTitle className="text-2xl font-semibold text-gray-800">
              Database Connection
            </DialogTitle>
            <DialogDescription className="text-gray-600 mt-2">
              Connect to your PostgreSQL database
            </DialogDescription>
          </div>
        </DialogHeader>
        
        <div className="space-y-4">
          <div>
            <Label htmlFor="host">Host</Label>
            <Input
              id="host"
              value={connectionData.host}
              onChange={(e) => setConnectionData({ ...connectionData, host: e.target.value })}
            />
          </div>
          
          <div>
            <Label htmlFor="database">Database</Label>
            <Input
              id="database"
              value={connectionData.database}
              onChange={(e) => setConnectionData({ ...connectionData, database: e.target.value })}
            />
          </div>
          
          <div>
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              value={connectionData.username}
              onChange={(e) => setConnectionData({ ...connectionData, username: e.target.value })}
            />
          </div>
          
          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              value={connectionData.password}
              onChange={(e) => setConnectionData({ ...connectionData, password: e.target.value })}
            />
          </div>
          
          <div className="flex gap-3 pt-4">
            <Button variant="outline" className="flex-1">
              Cancel
            </Button>
            <Button onClick={handleConnect} className="flex-1">
              <Database className="w-4 h-4 mr-2" />
              Connect
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
