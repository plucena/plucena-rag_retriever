# Social Media Admin Dashboard

## Project Overview
A comprehensive admin UI for PostgreSQL database containing social media and content data. Features include LinkedIn posts with engagement metrics, podcast episodes, tweets, YouTube video transcriptions, YouTube video tracking data, and TikTok content. The interface emphasizes search functionality as a primary feature with a clean, ultra-minimal interface that prioritizes finding content across all data sources.

## Database Configuration
**Current Database:** Neon PostgreSQL (Verified Working)
- Host: ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech
- Port: 5432
- Database: neondb
- Username: neondb_owner
- Password: npg_adEVu6O3sIoG
- SSL Mode: require
- Status: Active with 13,106 imported records
- Last Updated: 2025-06-24

**Previous Database:** 
- Host: 35.226.201.25:5432 (postgres/AkeJHzppLn1rIv1S)

## User Preferences
- Authentication: Single user account with username "admin" and password "AkeJHzppLn1rIv1S" (hardcoded)
- Branding: All AI references use "MyBot" instead of "Gemini AI"
- UI Behavior: X icons should always be visible (not hover-only)
- Layout: Search sections use 90% width with left alignment, not centered
- UX: Ask page uses placeholder text instead of prefilled input values

## Project Architecture

### Authentication
- Single hardcoded user authentication system
- Protected routes using ProtectedRoute component
- Session management with express-session

### Database Tables
- linkedin: LinkedIn posts with engagement metrics
- podcast_data: Podcast episodes
- tweets: Twitter posts
- youtube_transcriptions_alt: YouTube video transcriptions
- youtube_videos: YouTube video tracking
- tiktok_transcriptions: TikTok transcriptions (note: table name has extra 'c')
- tiktok_videos: TikTok video data
- Various config tables for data source management

### Key Features
- **YouTube Trending Analysis**: Advanced topic analysis with 20 trending topics displaying keywords and related videos with authentic database summaries
- **Twitter Trending Analysis**: 30 trending topics in 6x5 grid with full tweet content display from database
- **Podcast Trending Analysis**: 30 trending topics with full episode details including titles, authors, summaries, and direct listen links
- **Social Media Settings**: Topic management for data sources
- **Crypto Price Trends**: Real-time cryptocurrency data with report generation
- **MyBot AI**: Search and analysis functionality across all content types
- **Google Trends**: AI and Crypto topics analysis
- **TikTok Management**: Comprehensive TikTok content management
- **Reports**: Google Drive integration for accessing folders
- **Social Trends V0/V0.1**: Consolidated trending words with management capabilities

### Google Drive Integration
- Read-only access using API key
- Crypto folder: 1_4B_wt3Sr5lkWyToS9vwbnXtLCsSBHQA
- General folder: 139FiGPg1QxBi236DT_d8MOqzdjY2vjAH
- Other folder: 1D9x7E_-FfxyYNs9hGC8P4PML7N5kgftz

## Recent Changes
- **2025-09-02**: Reorganized sidebar navigation - moved YouTube, Tweets, Podcasts, and TikTok from main navigation to SETTINGS section for better organization
- **2025-09-02**: Removed "TRENDS K-means" placeholder section and "SOON HERE" menu items to clean up navigation interface
- **2025-09-02**: Enhanced navigation structure with clear sections: Main navigation, AGENTS (Ask MyBot, Ask Influencers), and SETTINGS (data source pages)
- **2025-08-31**: Implemented comprehensive background preloading strategy to eliminate slow loading times for trending analysis
- **2025-08-31**: Created smart preloader hook that prefetches YouTube, Twitter, Podcasts, and TikTok trending data after login
- **2025-08-31**: Added background prefetching with 1-second delay in AuthProvider after successful login
- **2025-08-31**: Brought YouTube trending modal logic to podcasts page with tab navigation, AskMyBotWithPodcasts component, and rich episode display
- **2025-08-31**: Replaced PodcastsTopicModal component with inline YouTube-style modal featuring "Trends" and "Related Episodes" tabs
- **2025-08-31**: Enhanced podcasts trending with embedded AI chat functionality and episode summaries integration
- **2025-08-15**: Successfully implemented TikTok Trending Topics section on TikTok Transcriptions page using external API (https://tube-trends-percivallucena.replit.app/api/analyze-tiktok)
- **2025-08-15**: Created TikTokTopicModal component with full transcription display from database (title, description, complete transcription)
- **2025-08-15**: Added proxy route `/proxy/tiktok-trending-analysis` with parameters: n_topics=30, max_features=2000, limit=452
- **2025-08-15**: TikTok trending table displays 30 topics in 6x5 grid with counting numbers (1-30) and Video icons
- **2025-08-15**: Modal shows complete video transcriptions, descriptions, and direct links to TikTok videos
- **2025-08-15**: Enhanced TikTok modal to query tiktok_transcriptions table on Neon database for authentic video content
- **2025-08-15**: All five platforms (YouTube, Twitter, Podcasts, LinkedIn, TikTok) now have complete trending functionality with database integration
- **2025-08-15**: Successfully implemented LinkedIn Trending Topics section on LinkedIn page using external API (https://tube-trends-percivallucena.replit.app/api/analyze-linkedin)
- **2025-08-15**: Added LinkedInTopicModal component with authentic LinkedIn post content from text_content column in Neon database
- **2025-08-15**: Created proxy route `/proxy/linkedin-trending-analysis` with parameters: n_topics=30, max_features=2000, limit=1185
- **2025-08-15**: LinkedIn trending table displays 30 topics in 6x5 grid with counting numbers (1-30) and Users icons
- **2025-08-15**: Added "Ask MyBot" functionality for LinkedIn trending topics with keyword extraction
- **2025-08-15**: LinkedIn modal shows post authors, content, engagement stats and "View Post" buttons linking to LinkedIn URLs
- **2025-08-15**: Enhanced LinkedIn modal to query linkedin table on Neon database for authentic post content using post_urn matching
- **2025-08-15**: Successfully integrated LinkedIn trending analysis with authentic database content - verified working with post URNs like 7213956084544221185, 7305169384887504897
- **2025-08-15**: All four major platforms (YouTube, Twitter, Podcasts, LinkedIn) now have complete trending topics functionality with database integration
- **2025-08-15**: Implemented Podcast Trending Topics section on podcasts page using external API (https://tube-trends-percivallucena.replit.app/api/analyze-podcasts)
- **2025-08-15**: Added PodcastsTopicModal component with full episode details from database (episode_title, feed_author, episode_summary, episode_description)
- **2025-08-15**: Created proxy route `/proxy/podcasts-trending-analysis` with parameters: n_topics=30, max_features=3000, limit=3060
- **2025-08-15**: Podcast trending table displays 30 topics in 6x5 grid with counting numbers (1-30) and Headphones icons
- **2025-08-15**: Added "Ask MyBot" functionality for podcast trending topics with keyword extraction
- **2025-08-15**: Podcast modal shows episode titles, authors, summaries and "Listen" buttons linking to episode URLs
- **2025-08-15**: Enhanced podcast modal to query podcast_data table on Neon database for authentic episode summaries
- **2025-08-15**: Created `/api/podcasts/batch` endpoint to fetch multiple episodes by IDs with episode_summary column data
- **2025-08-15**: Modal now displays keywords as title and loads real episode summaries from database instead of placeholder text
- **2025-08-15**: Implemented loading states and proper error handling for database queries in podcast trending modal
- **2025-08-15**: Fixed podcast modal to use correct podcast_guid from trending API for exact database matching
- **2025-08-15**: Modal now makes individual API calls using podcast_guid to fetch authentic episode_summary from episode_summary column
- **2025-08-15**: Successfully integrated podcast trending analysis with authentic database content from Neon PostgreSQL
- **2025-08-15**: Fixed column width inconsistency in Twitter trending topics table using table-fixed layout and w-1/5 width
- **2025-08-15**: Enhanced Twitter trending topics modal to fetch and display full tweet content from database (author_name, author_username, full_text, timestamps)
- **2025-08-15**: Renamed YouTube section header to "YouTube Trending Topics by MyAlgorithm V.0.1" for clarity
- **2025-08-14**: Added Twitter Trending Topics section to tweets page using external API (https://tube-trends-percivallucena.replit.app/api/analyze-tweets)
- **2025-08-14**: Implemented 30 trending topics display in 6x5 grid layout similar to YouTube trending section
- **2025-08-14**: Added "Ask MyBot" functionality for each Twitter trending topic with keyword extraction
- **2025-08-14**: Successfully implemented "Read the Transcription" feature in YouTube trending topics modals
- **2025-08-14**: Fixed transcription modal to use same working logic as main YouTube Videos page (TranscriptionModal component and handleViewTranscription function)
- **2025-08-14**: Transcription button now properly fetches data from youtube_transcriptions_alt table via /api/youtube-transcriptions/ endpoint
- **2025-08-14**: Enhanced trending terms modal with working "Read the Transcription" button alongside "Watch on YouTube" link
- **2025-08-14**: Removed "Trends by Social Media Type" menu item from left sidebar per user request
- **2025-08-14**: Fixed search functionality to use OR logic instead of AND for multiple search terms
- **2025-08-14**: Resolved server startup issues with TikTok schema imports and TypeScript errors
- **2025-08-14**: Successfully implemented YouTube trending topics analysis with authentic database summaries
- **2025-08-14**: Fixed trending topics display to show original 20 API topics with keywords alongside 231 enriched video summaries
- **2025-08-14**: Backend now creates comprehensive video-to-summary mapping from ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech database
- **2025-08-14**: Frontend properly displays trending keywords ('going', 'bitcoin', 'ethereum') with clickable video modals containing real summaries
- **2025-08-06**: Renamed "YouTube Transcriptions" to "YouTube Videos" with Play icon in sidebar menu
- **2025-08-06**: Added summary field to YouTube transcriptions database table
- **2025-08-06**: Fixed YouTube video summary display to use summary field instead of truncated transcription
- **2025-08-06**: Updated "Ask MyBot" button to use Bot icon matching sidebar consistency
- **2025-06-24**: Successfully migrated database to Neon PostgreSQL (ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech)
- **2025-06-24**: Applied Drizzle schema migration to new Neon database
- **2025-06-24**: Successfully imported complete Cloud SQL export data into Neon database
- **2025-06-24**: All data tables populated with authentic data: LinkedIn (1,085), podcasts (2,952), tweets (8,140), YouTube transcriptions (197), YouTube videos (203), TikTok videos (226), TikTok transcriptions (303)
- **2025-06-24**: Fixed database connection issue - application now properly connects to correct Neon instance with all imported data accessible
- **2025-06-24**: COMPLETED: Cloud SQL migration with 13,106 total records successfully migrated and verified working in application
- **2025-06-24**: Removed database settings page and connection modal per user request
- Implemented crypto report generation with download and Google Drive folder access
- Fixed Google Drive upload limitations by providing direct folder access
- Added Ask button functionality to Social Trends pages
- Enhanced search highlighting across all data tables

## Technical Notes
- API fixes: Search endpoint uses "query" parameter, not "searchTerm"
- Gemini API: Requires "model" role for AI responses
- Menu organization: "Social Trends V0.1" positioned as 4th option in sidebar
- Google Drive: Current API key only supports reading, not uploads