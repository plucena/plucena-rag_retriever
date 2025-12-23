import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Dashboard from "@/pages/dashboard";
import TableView from "@/pages/table-view";
import TrendingTerms from "@/pages/trending-terms";
import TrendingSettings from "@/pages/trending-settings";
import DatasourceSettings from "@/pages/datasource-settings";
import CryptoTrending from "@/pages/crypto-trending";
import GoogleTrendsPage from "@/pages/google-trends";
import TrendsV01Page from "@/pages/trending-v01";
import AskPage from "@/pages/ask-page";
import TiktokQueue from "@/pages/tiktok-queue";
import TiktokTranscriptions from "@/pages/tiktok-transcriptions";
import Reports from "@/pages/reports";
import AuthPage from "@/pages/auth-page";
import InfluencersPage from "@/pages/influencers";
import TrendsReports from "@/pages/trends-reports";
import { Sidebar } from "@/components/sidebar";
import { AuthProvider } from "@/hooks/use-auth";
import { ProtectedRoute } from "@/lib/protected-route";
import { PasswordProtected } from "@/components/password-protected";

function Router() {
  return (
    <Switch>
      {/* Only show Trends Reports page without sidebar - fully public, no auth */}
      <Route path="/" component={() => (
        <div className="min-h-screen bg-slate-50">
          <TrendsReports />
        </div>
      )} />
      
      {/* Redirect all other routes to home */}
      <Route path="/:rest*" component={() => (
        <div className="min-h-screen bg-slate-50">
          <TrendsReports />
        </div>
      )} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
