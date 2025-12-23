
interface HeaderProps {
  currentSection: string;
}

const sectionTitles: Record<string, { title: string; subtitle: string }> = {
  dashboard: {
    title: "Dashboard Overview",
    subtitle: "Monitor your social media data collection",
  },
  linkedin: {
    title: "LinkedIn Posts",
    subtitle: "Manage your LinkedIn post data",
  },
  tweets: {
    title: "Twitter Data",
    subtitle: "Manage your Twitter data",
  },
  tiktok: {
    title: "TikTok Videos",
    subtitle: "Manage your TikTok video data",
  },
  youtube: {
    title: "YouTube Videos",
    subtitle: "Manage your YouTube video data",
  },
  podcasts: {
    title: "Podcast Data",
    subtitle: "Manage your podcast episode data",
  },
  config: {
    title: "Configuration",
    subtitle: "Configure data sources and collection settings",
  },
  export: {
    title: "Export Data",
    subtitle: "Export your social media data in various formats",
  },
  database: {
    title: "Database Browser",
    subtitle: "Execute SQL queries and browse your database",
  },
  "trust-sources": {
    title: "Manage Trust Sources",
    subtitle: "Configure data sources for social media content collection",
  },
  "import-monitor": {
    title: "Import Flows Monitor",
    subtitle: "Track and monitor import flows in real-time",
  },
  "tiktok-transcriptions": {
    title: "TikTok Transcriptions",
    subtitle: "View and manage TikTok video transcriptions",
  },
  "youtube-transcriptions": {
    title: "YouTube Transcriptions",
    subtitle: "View and manage YouTube video transcriptions",
  },
  "google-sheets-sync": {
    title: "Google Sheets Sync",
    subtitle: "Manage trust sources using Google Sheets",
  },
};

export default function Header({ currentSection }: HeaderProps) {
  const sectionInfo = sectionTitles[currentSection] || sectionTitles.dashboard;

  return (
    <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-800">{sectionInfo.title}</h2>
          <p className="text-sm text-gray-600 mt-1">{sectionInfo.subtitle}</p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center text-sm text-gray-600">
            <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
            <span>Connected to PostgreSQL</span>
          </div>
        </div>
      </div>
    </header>
  );
}
