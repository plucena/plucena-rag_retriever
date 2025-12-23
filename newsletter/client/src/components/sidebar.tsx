import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import {
  Search,
  Users,
  Mic,
  MessageSquare,
  Video,
  FileText,
  Settings,
  TrendingUp,
  LogOut,
  DollarSign,
  Bot,
  Filter,
  Share2,
  Globe,
  Database,
  Play,
  Workflow,
  BarChart3
} from "lucide-react";

export function Sidebar() {
  const [location] = useLocation();
  const { logoutMutation } = useAuth();

  const { data: stats } = useQuery({
    queryKey: ['/api/dashboard/stats'],
  });

  const handleLogout = () => {
    logoutMutation.mutate();
  };

  const navigation = [
    {
      name: "Manage Trusted Sources",
      href: "/datasource-settings",
      icon: Share2,
      current: location === "/datasource-settings" || location === "/"
    },
    {
      name: "Trends Reports",
      href: "/trends-reports",
      icon: TrendingUp,
      current: location === "/trends-reports"
    }
  ];

  const dataSourceNavigation = [
    {
      name: "News Room",
      href: "/youtube-transcriptions",
      icon: FileText,
      current: location === "/youtube-transcriptions",
    },
    {
      name: "Scrapper",
      href: "https://myscrapper.replit.app/",
      icon: Workflow,
      current: false,
      external: true
    }
  ];

  return (
    <>
      <aside className="w-64 bg-white shadow-sm border-r border-gray-200 flex flex-col">
        <div className="p-6 border-b border-gray-200">
          <h1 className="text-xl font-bold text-gray-900 flex items-center">
            <Database className="w-6 h-6 mr-2 text-primary" />
            My Cockpit
          </h1>
        </div>
        
        {/* Request New Feature */}
        <div className="p-4 border-b border-gray-200">
          <div className="text-sm">
            <a 
              href="https://docs.google.com/forms/d/e/1FAIpQLScwssob3ashe81m-LuHEnp1ZWW6RIF8PDhzCCsEv735LlKp2w/viewform?usp=sharing&ouid=109418751303111467731" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-blue-600 hover:text-blue-800 underline"
            >
              Request New Feature
            </a>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-2">
          {navigation.map((item, index) => {
            const Icon = item.icon;
            return (
              <div key={item.name}>
                {(item as any).external ? (
                  <a 
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors text-gray-700 hover:bg-gray-50`}
                  >
                    <Icon className="w-4 h-4 mr-3" />
                    <span className="flex-1">{item.name}</span>
                  </a>
                ) : (
                  <Link href={item.href}>
                    <div className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                      item.current
                        ? 'bg-primary text-primary-foreground'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}>
                      <Icon className="w-4 h-4 mr-3" />
                      <span className="flex-1">{item.name}</span>
                    </div>
                  </Link>
                )}
              </div>
            );
          })}

          {/* Agents Section */}
          <div className="border-t border-gray-200 my-2">
            <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mt-3 mb-2">AGENTS</div>
            <Link href="/ask-mybot">
              <div className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                location === "/ask-mybot"
                  ? 'bg-primary text-primary-foreground'
                  : 'text-gray-700 hover:bg-gray-50'
              }`}>
                <Bot className="w-4 h-4 mr-3" />
                <span className="flex-1">Ask MyBot</span>
              </div>
            </Link>
          </div>

          {/* Settings Section */}
          <div className="border-t border-gray-200 my-2">
            <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mt-3 mb-2">SETTINGS</div>
            {dataSourceNavigation.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.name}>
                  {(item as any).external ? (
                    <a 
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors text-gray-700 hover:bg-gray-50`}
                    >
                      <Icon className="w-4 h-4 mr-3" />
                      <span className="flex-1">{item.name}</span>
                    </a>
                  ) : (
                    <Link href={item.href}>
                      <div className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                        item.current
                          ? 'bg-primary text-primary-foreground'
                          : 'text-gray-700 hover:bg-gray-50'
                      }`}>
                        <Icon className="w-4 h-4 mr-3" />
                        <span className="flex-1">{item.name}</span>
                      </div>
                    </Link>
                  )}
                </div>
              );
            })}
          </div>

          {/* RAG - Last Option */}
          <div className="border-t border-gray-200 my-2">
            <a 
              href="https://tube-trends-percivallucena.replit.app/"
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors text-gray-700 hover:bg-gray-50`}
            >
              <Database className="w-4 h-4 mr-3" />
              <span className="flex-1">RAG</span>
            </a>
          </div>
          
          {/* Logout section */}
          <div className="space-y-2">
            <div className="border-t border-gray-200 my-2"></div>

            <div
              className="flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors text-gray-700 hover:bg-gray-50 cursor-pointer"
              onClick={handleLogout}
            >
              <LogOut className="w-4 h-4 mr-3" />
              <span className="flex-1">{logoutMutation.isPending ? "Logging out..." : "Logout"}</span>
            </div>
          </div>
        </nav>
      </aside>
    </>
  );
}
