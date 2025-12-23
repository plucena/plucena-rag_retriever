# Social Media Data Platform

## Overview

This application is a full-stack social media data aggregation and analysis platform built with React and Express.js. It provides a comprehensive dashboard for collecting, storing, and analyzing content from multiple social media platforms including LinkedIn, Twitter, TikTok, YouTube, and Podcasts. The platform features a modern React frontend with shadcn/ui components and an Express.js backend with PostgreSQL database integration using Drizzle ORM.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter for client-side routing
- **State Management**: TanStack Query (React Query) for server state
- **UI Components**: shadcn/ui component library with Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming
- **Build Tool**: Vite for development and production builds

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Neon serverless driver
- **ORM**: Drizzle ORM for type-safe database operations
- **API Design**: RESTful APIs with standardized response formats
- **Development**: Hot reload with tsx for TypeScript execution

### Database Schema
The application uses a PostgreSQL database with the following main tables:
- `linkedin`: Stores LinkedIn posts with engagement metrics and author information
- `linkedin_config`: Configuration settings for LinkedIn data collection
- Additional tables for tweets, tiktok_videos, youtube_videos, and podcast_data (referenced in codebase)

Key features of the schema:
- **Enums**: For author types, commenter scopes, and share audiences
- **Rich Metadata**: Comprehensive post information including engagement metrics
- **Temporal Data**: Timestamps for creation and updates
- **Flexible Content**: Text content with URL references

## Key Components

### Data Management
- **Storage Layer**: Comprehensive storage interface with CRUD operations for all platforms
- **Query System**: Pagination, search, and filtering capabilities
- **Configuration Management**: Platform-specific configuration storage

### User Interface
- **Dashboard**: Overview statistics and charts for all platforms
- **Platform Pages**: Dedicated pages for each social media platform
- **Data Tables**: Reusable table component with pagination and actions
- **Modals**: Connection setup and record management dialogs

### Charts and Analytics
- **Engagement Charts**: Visual representation of engagement metrics
- **Platform Distribution**: Data distribution across different platforms
- **Export Functionality**: Multiple export formats (CSV, JSON, SQL)

## Data Flow

1. **Data Collection**: Platform-specific configurations define data sources
2. **Data Processing**: Incoming data is validated and stored using Drizzle schemas
3. **API Layer**: Express routes provide RESTful access to stored data
4. **Frontend Queries**: React Query manages data fetching and caching
5. **User Interface**: Components render data with real-time updates

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: PostgreSQL database connectivity
- **drizzle-orm**: Type-safe database operations
- **@tanstack/react-query**: Server state management
- **express**: Web framework for APIs
- **wouter**: Lightweight React routing

### UI Dependencies
- **@radix-ui/***: Accessible UI primitives
- **tailwindcss**: Utility-first CSS framework
- **lucide-react**: Icon library
- **class-variance-authority**: Component variant management

### Development Dependencies
- **tsx**: TypeScript execution for development
- **vite**: Build tool and development server
- **esbuild**: Production bundling

## Deployment Strategy

### Development Environment
- **Local Development**: Vite dev server with HMR
- **Database**: Neon PostgreSQL with environment-based configuration
- **Hot Reload**: Full-stack development with automatic restarts

### Production Deployment
- **Build Process**: Vite builds frontend to `dist/public`, esbuild bundles server
- **Deployment Target**: Replit autoscale deployment
- **Port Configuration**: Server runs on port 5000, external port 80
- **Static Assets**: Frontend served from Express server

### Environment Configuration
- **Database URL**: Required environment variable for PostgreSQL connection
- **Development Mode**: Conditional Vite integration and development tools
- **Production Mode**: Optimized builds with static asset serving

## Changelog

```
Changelog:
- June 24, 2025: Initial setup
- June 24, 2025: Database populated with sample social media data
- June 24, 2025: DBeaver connection established with SSL configuration
- June 24, 2025: All platform APIs functional and returning data
- June 24, 2025: Built-in Database Browser added to resolve DBeaver SCRAM-SHA-256 issues
- August 6, 2025: Fixed application scrolling layout issue preventing Database Browser usage
- August 6, 2025: Enhanced Database Browser with auto-executing sample queries and improved results display
- August 28, 2025: Implemented complete YouTube video import system with Apify integration
- August 28, 2025: Added detailed import reporting with per-channel statistics and progress visualization
- August 28, 2025: Enhanced duplicate detection to prevent database constraint violations
- August 28, 2025: Fixed YouTube import timeout issues and server stability problems
- August 28, 2025: Successfully implemented comprehensive import reports showing collection updates and statistics
- August 28, 2025: Implemented complete YouTube transcription import system using Apify's video transcript scraper
- August 28, 2025: Added detailed transcription import reporting with per-video statistics and error handling
- August 29, 2025: Fixed navigation menu data counts to display real-time database statistics with auto-refresh
- August 29, 2025: Simplified database configuration to use single Neon database, removed local PostgreSQL dependency
- August 29, 2025: Implemented true per-profile TikTok intelligence with tiktoker_name column and 50+ video threshold
- August 29, 2025: Added smart import skipping logic that only imports from tiktokers with <50 unparsed videos
- August 29, 2025: Successfully populated all 10 configured TikTok profiles with 100 videos each (~1,000 total TikTok videos)
- August 29, 2025: Implemented comprehensive tweets import flow using Apify's Twitter scraper (nfp1fpt5gUlBwPcor)
- August 29, 2025: Added tweets import UI with progress tracking, detailed results modal, and error handling
- August 29, 2025: Successfully integrated Make.com blueprint specification for multi-profile Twitter data collection
- August 29, 2025: Fixed critical React rendering issue in tweets page that caused "Run Import Tweets Flow" button to disappear
- August 29, 2025: Rebuilt tweets page using native HTML elements and inline styles for stable rendering
- August 29, 2025: Implemented comprehensive TikTok transcriptions import flow using Apify's Video Transcript Scraper
- August 29, 2025: Added TikTok transcriptions import UI with progress tracking, detailed results modal, and error handling
- August 29, 2025: Successfully integrated video transcription processing that marks videos as parsed and stores transcription data
- August 29, 2025: Created comprehensive Import Monitor page with real-time tracking of all import flows
- August 29, 2025: Integrated import flow tracking system into TikTok transcriptions and YouTube transcriptions imports
- August 29, 2025: Added Import Monitor to sidebar navigation with auto-refresh every 2 seconds showing progress, stats, and status
- August 31, 2025: Fixed critical YouTube transcription import issue: reset 130 incorrectly marked videos, now showing 600 parsed and 2 unparsed videos
- August 31, 2025: Removed artificial 10-video limit from YouTube transcription import to process all available videos at once
- August 31, 2025: Fixed data integrity issue: 175 videos in youtube_transcriptions_alt table had null created_time, completed sync from youtube_videos table - all 600 transcriptions now have valid timestamps
- September 1, 2025: Integrated TikTok videos import flow with Import Monitor system for real-time progress tracking
- September 1, 2025: Added parsed filter button to TikTok videos page - users can now filter to show only unparsed videos (parsed=false)
- September 1, 2025: Verified TikTok Transcriptions import flow is fully integrated with Import Monitor system - real-time progress tracking already implemented
- September 1, 2025: Fixed tweets import flow to set created_at field for new tweets only, preserving existing dates on updates
- September 1, 2025: Enhanced tweets import monitoring to show detailed statistics: new inserts vs existing tweets skipped
- September 2, 2025: Made YouTube "Summarize All Videos" process monitorable through Import Monitor system
- September 2, 2025: Removed 10-video limit from YouTube summarization - now processes all available videos without summaries
- October 15, 2025: Removed old linkedin and tweets data tables from codebase (all content now stored in youtube_transcriptions_alt)
- October 15, 2025: Kept linkedin_config and tweets_config tables for Trusted Sources management
- October 15, 2025: Removed old CRUD routes for LinkedIn posts and tweets data operations
- October 15, 2025: Kept tweets import endpoint that writes to youtube_transcriptions_alt table with mediaType='Twitter'
- October 17, 2025: Implemented auto-run scheduler system for tweets import with weekday/hour/minute configuration
- October 17, 2025: Added schedule_config database table to store scheduled job configurations
- October 17, 2025: Created scheduler service that checks every 5 minutes and triggers scheduled imports
- October 17, 2025: Added schedule configuration UI to tweets page with add/delete functionality
- October 17, 2025: Fixed scheduler authentication issues by allowing internal requests to bypass auth middleware
- October 17, 2025: Fixed scheduler infinite retrigger bug by updating lastRun before job execution instead of after
- October 17, 2025: Removed immediate scheduler check on startup to prevent unnecessary triggers
- October 17, 2025: Extended auto-run scheduler to podcasts page - users can now schedule automatic podcast imports
- October 17, 2025: Updated scheduler service to support 'podcasts' job type alongside 'tweets'
- October 17, 2025: Added auto-run scheduler to YouTube Transcriptions page - users can now schedule automatic transcription imports
- October 17, 2025: Updated scheduler service to support 'youtube-transcriptions' job type
- October 17, 2025: Fixed critical scheduler authentication issue for YouTube Transcriptions - removed isAuthenticated middleware from route
- October 17, 2025: Implemented import_flows database table to persist import job history
- October 17, 2025: Enhanced Dashboard to display latest 20 import runs with flow name, start time, end time, and statistics
- October 17, 2025: Updated all import flow tracking functions to automatically save to database for permanent record keeping
- October 17, 2025: Made sidebar "My Scrapper" header clickable - redirects to Dashboard when clicked
- October 17, 2025: Fixed critical async bug preventing import flows from saving to database - changed from fire-and-forget to proper await pattern
- October 17, 2025: Added automatic cleanup of stuck "running" flows on server startup to prevent dashboard showing old incomplete imports
- October 17, 2025: Dashboard and Import Monitor now show consistent data - completed flows marked as failed if server restarted during execution
```

## User Preferences

```
Preferred communication style: Simple, everyday language.
```