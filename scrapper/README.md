# Social Media Data Aggregation Platform

A full-stack application for collecting, storing, and analyzing content from multiple social media platforms including LinkedIn, Twitter/X, TikTok, YouTube, and Podcasts.

## Tech Stack

### Frontend
- **React 18** with TypeScript
- **Wouter** for client-side routing
- **TanStack Query (React Query)** for server state management
- **shadcn/ui** component library with Radix UI primitives
- **Tailwind CSS** for styling
- **Vite** for development and builds

### Backend
- **Express.js** with TypeScript
- **PostgreSQL** with Neon serverless driver
- **Drizzle ORM** for type-safe database operations
- **Google Gemini AI** for content summarization
- **Apify API** for web scraping and data collection

## Project Structure

```
.
├── client/                      # Frontend application
│   └── src/
│       ├── components/          # Reusable UI components
│       │   ├── layout/          # Layout components (Sidebar, etc.)
│       │   └── ui/              # shadcn/ui components
│       ├── lib/                 # Utility libraries
│       │   └── queryClient.ts   # TanStack Query configuration
│       ├── pages/               # Page components (routes)
│       │   ├── dashboard.tsx
│       │   ├── linkedin.tsx
│       │   ├── tweets.tsx
│       │   ├── tiktok.tsx
│       │   ├── tiktok-transcriptions.tsx
│       │   ├── youtube.tsx
│       │   ├── youtube-transcriptions.tsx
│       │   ├── podcasts.tsx
│       │   └── import-monitor.tsx
│       ├── App.tsx              # Main app component with routing
│       └── index.css            # Global styles and theme
│
├── server/                      # Backend application
│   ├── index.ts                 # Express server entry point
│   ├── routes.ts                # API route definitions
│   ├── storage.ts               # Database storage layer (IStorage interface)
│   ├── db.ts                    # Database connection setup
│   ├── auth.ts                  # Authentication configuration
│   ├── gemini.ts                # Google Gemini AI integration
│   └── vite.ts                  # Vite integration for development
│
├── shared/                      # Shared code between frontend and backend
│   └── schema.ts                # Database schema and TypeScript types
│
├── .env.example                 # Environment variables template
└── package.json                 # Dependencies and scripts
```

## Key Features

### 1. Multi-Platform Data Collection
- **LinkedIn**: Posts with engagement metrics
- **Twitter/X**: Tweets from configured profiles
- **TikTok**: Videos with metadata and transcriptions
- **YouTube**: Videos with transcriptions and AI summaries
- **Podcasts**: Episodes with transcriptions

### 2. Automated Import Flows
- Integration with Apify API for web scraping
- Real-time import progress tracking
- Batch processing with error handling
- Import Monitor dashboard for all active flows

### 3. AI-Powered Features
- Automatic transcription import
- AI-generated summaries using Google Gemini
- Batch summarization for multiple videos

### 4. Data Management
- Search and filter capabilities
- Pagination for large datasets
- Export functionality (CSV, JSON, SQL)
- Database browser for direct SQL queries

## Database Schema

The application uses PostgreSQL with the following main tables:

### Core Tables
- `youtube_transcriptions_alt` - **Unified content table** storing all imported content (YouTube, Twitter, TikTok, Podcasts) with `mediaType` field for differentiation
- `tiktok_videos` - TikTok video metadata (used for import tracking)
- `youtube_videos` - YouTube video metadata (used for import tracking)

### Configuration Tables (Trusted Sources)
- `linkedin_config` - LinkedIn data collection settings
- `tweets_config` - Twitter profiles to monitor
- `tiktok_config` - TikTok profiles to track
- `youtube_config` - YouTube channels to follow
- `podcasts_config` - Podcast RSS feeds

### Architecture Notes
- **All imported content** (tweets, LinkedIn posts, podcast episodes, video transcriptions) is stored in `youtube_transcriptions_alt` table
- The `mediaType` field distinguishes between different content types: 'YouTube', 'Twitter', 'Podcast', 'TikTok'
- `tiktok_videos` and `youtube_videos` tables are used for import metadata and tracking

### Key Schema Features
- Unified storage model with platform differentiation via `mediaType`
- Rich metadata fields (views, likes, comments, duration)
- Temporal data tracking (upload dates, creation times)
- Transcription and summary support for all content types

## Setup Instructions

### Prerequisites
- Node.js 18+ installed
- PostgreSQL database (Neon recommended)
- API keys for:
  - Google Gemini AI
  - Apify API

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/YaruLabs/ma_scrapper.git
   cd ma_scrapper
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` and add your credentials:
   - `DATABASE_URL` - PostgreSQL connection string
   - `GOOGLE_API_KEY` - Google Gemini API key
   - `APIFY_API_TOKEN` - Apify API token
   - `SESSION_SECRET` - Random string for session encryption

4. **Push database schema**
   ```bash
   npm run db:push
   ```

5. **Start development server**
   ```bash
   npm run dev
   ```

The application will be available at `http://localhost:5000`

## API Endpoints

### LinkedIn (Configuration Only)
- `GET /api/linkedin/config` - Get LinkedIn configurations (Trusted Sources)
- `POST /api/linkedin/config` - Add LinkedIn configuration
- `DELETE /api/linkedin/config/:url` - Remove LinkedIn configuration

### Twitter/X
- `POST /api/tweets/import` - Import tweets from configured profiles (writes to youtube_transcriptions_alt)
- `GET /api/tweets/config` - Get Twitter configurations (Trusted Sources)
- `POST /api/tweets/config` - Add Twitter configuration
- `DELETE /api/tweets/config/:tweeterUrl` - Remove Twitter configuration

### TikTok
- `GET /api/tiktok/videos` - Get TikTok videos
- `POST /api/tiktok/videos/import` - Import TikTok videos
- `GET /api/tiktok/transcriptions` - Get TikTok transcriptions
- `POST /api/tiktok/transcriptions/import` - Import transcriptions

### YouTube
- `GET /api/youtube/videos` - Get YouTube videos
- `POST /api/youtube/videos/import` - Import YouTube videos
- `GET /api/youtube/transcriptions` - Get YouTube transcriptions
- `POST /api/youtube/transcriptions/import` - Import transcriptions
- `POST /api/youtube/transcriptions/:videoId/summarize` - Generate AI summary
- `POST /api/youtube/transcriptions/summarize-all` - Batch summarize all videos

### Dashboard & Monitoring
- `GET /api/dashboard/stats` - Get dashboard statistics
- `GET /api/import-flows` - Get all import flow statuses

## Development Workflow

### Running Locally
```bash
npm run dev
```
This starts both the Express backend and Vite frontend in development mode.

### Database Migrations
```bash
# Push schema changes to database
npm run db:push

# Force push (when data loss warning appears)
npm run db:push --force
```

### Code Structure Best Practices

1. **Data Model First**: Always define database schema in `shared/schema.ts` before implementing features
2. **Storage Layer**: Update `IStorage` interface in `server/storage.ts` for new CRUD operations
3. **Type Safety**: Use Drizzle-generated types throughout the application
4. **Component Reuse**: Leverage shadcn/ui components instead of custom implementations
5. **Query Management**: Use TanStack Query for all data fetching with proper cache invalidation

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `GOOGLE_API_KEY` | Google Gemini API key for AI features | Yes |
| `APIFY_API_TOKEN` | Apify API token for web scraping | Yes |
| `SESSION_SECRET` | Secret for session encryption | Yes |
| `PORT` | Server port (default: 5000) | No |
| `NODE_ENV` | Environment mode (development/production) | No |

## Key Features by Page

### Dashboard
- Overview statistics for all platforms
- Data distribution charts
- Quick access to import flows

### Platform Pages
- **LinkedIn**: Manage LinkedIn Trusted Sources (configuration only)
- **Tweets**: Import tweets from configured profiles (stored in unified content table)
- **TikTok Videos**: Video library with parsed/unparsed filters
- **TikTok Transcriptions**: Transcription viewer with modal display
- **YouTube Videos**: Video management with transcription status
- **YouTube Transcriptions**: Transcription viewer with AI summarization
- **Podcasts**: Podcast episode management with RSS import

**Note**: All imported content (tweets, podcasts, transcriptions) is stored in the unified `youtube_transcriptions_alt` table with platform differentiation via the `mediaType` field.

### Import Monitor
- Real-time tracking of all import flows
- Progress visualization
- Detailed statistics per import
- Auto-refresh every 2 seconds

### Database Browser
- Execute SQL queries directly
- View table schemas
- Sample queries for common operations
- Results viewer with export options

## Data Flow

1. **Configuration**: Set up profiles/channels to monitor in config tables (linkedin_config, tweets_config, etc.)
2. **Import**: Trigger import flows via API or UI buttons
3. **Processing**: Apify scrapes data, app stores in `youtube_transcriptions_alt` table with appropriate `mediaType`
4. **Enrichment**: AI generates summaries for transcriptions using Google Gemini
5. **Display**: UI components fetch and display data using React Query
6. **Export**: Users can export data in multiple formats (CSV, JSON, SQL)

### Unified Storage Architecture
All imported content flows into a single table (`youtube_transcriptions_alt`) for consistency:
- **Twitter imports** → `mediaType: 'Twitter'`
- **YouTube transcriptions** → `mediaType: 'YouTube'`
- **TikTok transcriptions** → `mediaType: 'TikTok'`
- **Podcast episodes** → `mediaType: 'Podcast'`

This unified approach simplifies querying, analytics, and AI processing across all platforms.

## Contributing

When adding new features:

1. Update database schema in `shared/schema.ts`
2. Add storage methods in `server/storage.ts`
3. Create API routes in `server/routes.ts`
4. Build UI components in `client/src/pages/`
5. Update this README if adding major functionality

## License

This project is proprietary software owned by YaruLabs.

## Support

For issues or questions, contact the YaruLabs team.
