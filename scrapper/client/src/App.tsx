import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import ConnectionModal from "@/components/modals/connection-modal";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import Dashboard from "@/pages/dashboard";
import LinkedIn from "@/pages/linkedin";
import Tweets from "@/pages/tweets";
import TikTok from "@/pages/tiktok";
import TikTokTranscriptions from "@/pages/tiktok-transcriptions";
import YouTube from "@/pages/youtube";
import YouTubeTranscriptions from "@/pages/youtube-transcriptions";
import Podcasts from "@/pages/podcasts";
import Configuration from "@/pages/configuration";
import Export from "@/pages/export";
import ImportMonitor from "@/pages/import-monitor";
import DatabaseBrowser from "@/pages/database-browser";
import TrustSources from "@/pages/trust-sources";
import GoogleSheetsSync from "@/pages/google-sheets-sync";
import Login from "@/pages/login";
import NotFound from "@/pages/not-found";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Show login page for any route when not authenticated
    return <Login />;
  }

  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/linkedin" component={LinkedIn} />
      <Route path="/tweets" component={Tweets} />
      <Route path="/tiktok" component={TikTok} />
      <Route path="/tiktok-transcriptions" component={TikTokTranscriptions} />
      <Route path="/youtube" component={YouTube} />
      <Route path="/youtube-transcriptions" component={YouTubeTranscriptions} />
      <Route path="/podcasts" component={Podcasts} />
      <Route path="/configuration" component={Configuration} />
      <Route path="/export" component={Export} />
      <Route path="/import-monitor" component={ImportMonitor} />
      <Route path="/database" component={DatabaseBrowser} />
      <Route path="/trust-sources" component={TrustSources} />
      <Route path="/google-sheets-sync" component={GoogleSheetsSync} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [isConnected, setIsConnected] = useState(false);
  const [currentSection, setCurrentSection] = useState("dashboard");

  useEffect(() => {
    // Check if already connected (in a real app, this would check actual connection)
    const connected = localStorage.getItem("dbConnected");
    if (connected === "true") {
      setIsConnected(true);
    }
  }, []);

  const handleConnect = () => {
    localStorage.setItem("dbConnected", "true");
    setIsConnected(true);
  };

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        {!isConnected ? (
          <>
            <ConnectionModal onConnect={handleConnect} />
            <Toaster />
          </>
        ) : (
          <AuthenticatedApp currentSection={currentSection} setCurrentSection={setCurrentSection} />
        )}
      </TooltipProvider>
    </QueryClientProvider>
  );
}

function AuthenticatedApp({ currentSection, setCurrentSection }: { currentSection: string; setCurrentSection: (section: string) => void }) {
  const { isAuthenticated, isLoading } = useAuth();

  // Show login page if not authenticated
  if (!isAuthenticated) {
    return (
      <>
        <Router />
        <Toaster />
      </>
    );
  }

  // Show dashboard layout if authenticated
  return (
    <>
      <div className="flex min-h-screen bg-gray-50">
        <Sidebar 
          currentSection={currentSection} 
          onSectionChange={setCurrentSection} 
        />
        <div className="flex-1 flex flex-col">
          <Header currentSection={currentSection} />
          <main className="flex-1 p-6">
            <Router />
          </main>
        </div>
      </div>
      <Toaster />
    </>
  );
}

export default App;
