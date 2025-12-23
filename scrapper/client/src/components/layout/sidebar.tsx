import { Link, useLocation } from "wouter";
import { Database, BarChart3, Settings, Download, Shield, FileSpreadsheet } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEffect } from "react";

interface SidebarProps {
  currentSection: string;
  onSectionChange: (section: string) => void;
}

export default function Sidebar({ currentSection, onSectionChange }: SidebarProps) {
  const [location] = useLocation();


  const navigationItems = [
    {
      title: "DATASOURCES",
      items: [
        { 
          name: "Tweets", 
          path: "/tweets", 
          icon: "fab fa-twitter", 
          section: "tweets",
          color: "text-blue-400"
        },
        { 
          name: "TikTok Videos", 
          path: "/tiktok", 
          icon: "fab fa-tiktok", 
          section: "tiktok",
          color: "text-black"
        },
        { 
          name: "TikTok Transcriptions", 
          path: "/tiktok-transcriptions", 
          icon: "fas fa-closed-captioning", 
          section: "tiktok-transcriptions",
          color: "text-gray-800"
        },
        { 
          name: "YouTube Videos", 
          path: "/youtube", 
          icon: "fab fa-youtube", 
          section: "youtube",
          color: "text-red-500"
        },
        { 
          name: "YouTube Transcriptions", 
          path: "/youtube-transcriptions", 
          icon: "fas fa-closed-captioning", 
          section: "youtube-transcriptions",
          color: "text-red-600"
        },
        { 
          name: "Podcasts", 
          path: "/podcasts", 
          icon: "fas fa-podcast", 
          section: "podcasts",
          color: "text-purple-500"
        },
      ],
    },
    {
      title: "Tools",
      items: [
        { name: "Import Monitor", path: "/import-monitor", icon: BarChart3, section: "import-monitor" },
        { name: "Manage Trust Sources", path: "/trust-sources", icon: Shield, section: "trust-sources" },
        { name: "Google Sheets Sync", path: "/google-sheets-sync", icon: FileSpreadsheet, section: "google-sheets-sync" },
        { name: "Export Data", path: "/export", icon: Download, section: "export" },
        { name: "Database Browser", path: "/database", icon: Database, section: "database" },
      ],
    },
  ];

  // Auto-detect section based on current location
  useEffect(() => {
    const pathToSection: Record<string, string> = {
      "/": "dashboard",
      "/tweets": "tweets",
      "/tiktok": "tiktok",
      "/tiktok-transcriptions": "tiktok-transcriptions",
      "/youtube": "youtube",
      "/youtube-transcriptions": "youtube-transcriptions",
      "/podcasts": "podcasts",
      "/import-monitor": "import-monitor",
      "/trust-sources": "trust-sources",
      "/google-sheets-sync": "google-sheets-sync",
      "/export": "export",
      "/database": "database",
    };

    const newSection = pathToSection[location];
    if (newSection && newSection !== currentSection) {
      onSectionChange(newSection);
    }
  }, [location, currentSection, onSectionChange]);

  return (
    <div className="w-64 bg-white shadow-lg border-r border-gray-200">
      <Link href="/">
        <div className="p-6 border-b border-gray-200 cursor-pointer hover:bg-gray-50 transition-colors">
          <div className="flex items-center">
            <Database className="text-2xl text-primary mr-3" />
            <div>
              <h1 className="text-lg font-semibold text-gray-800">My Scrapper</h1>
            </div>
          </div>
        </div>
      </Link>

      <nav className="mt-6">
        {navigationItems.map((group) => (
          <div key={group.title}>
            <div className="px-6 mb-4">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {group.title}
              </h3>
            </div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive = location === item.path;
                
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    className={cn(
                      "flex items-center px-6 py-3 text-sm font-medium transition-colors",
                      isActive
                        ? "border-r-2 border-primary bg-blue-50 text-primary"
                        : "text-gray-700 hover:bg-gray-50 hover:text-primary"
                    )}
                    onClick={() => onSectionChange(item.section)}
                  >
                    {typeof item.icon === "string" ? (
                      <i className={`${item.icon} mr-3 ${"color" in item ? item.color : ""}`}></i>
                    ) : (
                      <item.icon className="mr-3 w-5 h-5" />
                    )}
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </div>
            {group.title !== "Configuration" && <div className="mt-6" />}
          </div>
        ))}
      </nav>
    </div>
  );
}
