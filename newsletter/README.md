# Market Automation Newsletter

A comprehensive market automation and trend analysis platform that aggregates data from multiple social media sources and provides intelligent insights for content creation and market trend analysis.

## 🚀 Features

### Data Sources & Analytics
- **LinkedIn Integration**: Analyze posts, engagement metrics, and trending topics
- **YouTube Analytics**: Transcription analysis, video metadata, and content insights
- **TikTok Tracking**: Content monitoring and trend analysis
- **Twitter/X Analysis**: Tweet analysis and network visualization
- **Podcast Data**: Episode transcriptions and topic extraction
- **Google Trends**: Real-time trending topics and search volume analysis
- **News Aggregation**: Latest news analysis and summarization
- **Crypto Trends**: Cryptocurrency market analysis and trending topics

### AI-Powered Features
- **Ask MyBot**: Intelligent chatbot powered by Google's Gemini AI
- **Content Summarization**: Automated content analysis and summarization
- **Topic Modeling**: Advanced topic extraction and clustering using K-means
- **Trend Prediction**: AI-driven trend analysis and forecasting
- **Report Generation**: Automated market trend reports

### Visualization & Dashboard
- **Interactive Dashboard**: Real-time data visualization and analytics
- **Network Visualization**: Twitter network analysis with D3.js
- **Weighted Topic Analysis**: Visual representation of trending topics by source
- **Data Tables**: Comprehensive data viewing with sorting and filtering
- **Chart Components**: Built with Recharts for data visualization

### Authentication & Security
- **Password Protection**: Secure access to sensitive features
- **Session Management**: Express session-based authentication
- **Protected Routes**: Role-based access control

## 🛠 Tech Stack

### Frontend
- **React 18** with TypeScript
- **Vite** for fast development and building
- **Tailwind CSS** for styling
- **Radix UI** components for accessible UI
- **Framer Motion** for animations
- **Wouter** for client-side routing
- **TanStack Query** for data fetching and caching
- **D3.js** for data visualization

### Backend
- **Express.js** with TypeScript
- **Drizzle ORM** for database management
- **PostgreSQL** database
- **Google Generative AI** (Gemini) integration
- **WebSocket** support for real-time features

### Development Tools
- **ESBuild** for fast bundling
- **Drizzle Kit** for database migrations
- **TypeScript** for type safety
- **PostCSS** and **Autoprefixer**

## 📋 Prerequisites

- Node.js (v18 or higher)
- PostgreSQL database
- Google Generative AI API key
- Environment variables configured

## 🚦 Getting Started

### 1. Clone the Repository
```bash
git clone <repository-url>
cd ma_newsletter
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Environment Setup
Create a `.env` file in the root directory with the following variables:
```env
DATABASE_URL=postgresql://username:password@localhost:5432/ma_newsletter
GEMINI_API_KEY=your_gemini_api_key
SESSION_SECRET=your_session_secret
NODE_ENV=development
```

### 4. Database Setup
```bash
# Push database schema
npm run db:push
```

### 5. Development
```bash
# Start development server
npm run dev
```
The application will be available at `http://localhost:5000`

### 6. Production Build
```bash
# Build for production
npm run build

# Start production server
npm start
```

## 📁 Project Structure

```
ma_newsletter/
├── client/                 # Frontend React application
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── hooks/          # Custom React hooks
│   │   ├── lib/           # Utility functions and configurations
│   │   └── pages/         # Application pages/routes
├── server/                # Backend Express application
│   ├── auth.ts           # Authentication logic
│   ├── datasource-api.ts # Data source API integrations
│   ├── db.ts             # Database connection
│   ├── gemini.ts         # Google Gemini AI integration
│   ├── routes.ts         # API routes
│   └── index.ts          # Server entry point
├── shared/               # Shared types and schemas
│   └── schema.ts         # Database schema definitions
├── reports/              # Generated reports directory
└── package.json          # Project dependencies and scripts
```

## 🔧 Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run check` - TypeScript type checking
- `npm run db:push` - Push database schema changes

## 📊 API Endpoints

### Data Sources
- `GET /api/linkedin` - LinkedIn posts data
- `GET /api/youtube-videos` - YouTube video metadata
- `GET /api/youtube-transcriptions` - Video transcriptions
- `GET /api/tiktok-transcriptions` - TikTok content analysis
- `GET /api/tweets` - Twitter/X data
- `GET /api/podcast-data` - Podcast episodes and transcriptions
- `GET /api/news` - News articles and analysis

### Analytics
- `GET /api/trending-terms` - Current trending terms across platforms
- `GET /api/google-trends` - Google Trends data
- `GET /api/crypto-trends` - Cryptocurrency market trends
- `POST /api/ask-mybot` - AI chatbot interactions
- `GET /api/generate-report` - Generate trend analysis reports

### Data Management
- `POST /api/youtube-transcriptions/add` - Add YouTube video for analysis
- `POST /api/parse-transcriptions` - Parse and analyze transcriptions
- `DELETE /api/[source]/[id]` - Delete data entries

## 🤖 AI Integration

The platform integrates Google's Gemini AI for:
- **Intelligent Content Analysis**: Automated summarization and topic extraction
- **Conversational Interface**: Natural language queries about data
- **Trend Prediction**: AI-powered market trend analysis
- **Content Generation**: Automated report and insight generation

## 📈 Data Visualization

- **Topic Clustering**: K-means clustering for topic analysis
- **Network Graphs**: Social media connection visualization
- **Trend Charts**: Time-series data visualization
- **Engagement Metrics**: Interactive charts for performance tracking

## 🔒 Security Features

- Session-based authentication
- Password-protected sensitive routes
- Input validation with Zod schemas
- SQL injection prevention with Drizzle ORM
- CORS protection

## 🚀 Deployment

The application is configured for deployment on platforms like:
- **Replit** (configuration included)
- **Vercel**
- **Railway**
- **Docker** containers

## 📝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Open an issue in the repository
- Contact the development team

## 🔄 Updates

This README was last updated on October 15, 2025. For the latest changes and updates, please check the commit history and release notes.