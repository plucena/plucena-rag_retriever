# RAG Retriever - Social Media Topic Modeling

A comprehensive Flask-based web application that performs advanced topic modeling analysis on Social Media documents using Natural Language Processing (NLP) and machine learning techniques.

## 🎯 Overview

The Retriever in a Retrieval-Augmented Generation (RAG) system is the component responsible for efficiently finding and fetching the most relevant information from a vast, external knowledge base to help a Large Language Model (LLM) answer a user's query.

Think of the retriever as a highly specialized search engine that acts as the LLM's research assistant.

The retriever's operation is part of the RAG workflow and is typically broken down into a few steps:

1. Preparation (Indexing) 🗃️
Before the retriever can be used, the external knowledge base (documents, databases, etc.) must be pre-processed and indexed. This is done by the Scrapper project

2. RAG Retriever performs advanced topic modeling analysis on Social Media documents to discover trending topics and patterns.

The system uses two clustering algorithms:
- **NMF (Non-negative Matrix Factorization)** - Primary algorithm for topic discovery (active)
- **K-means Clustering** - Alternative clustering method (coming soon)


3. Context Exporter

The job of the retriever concludes with providing the context to the next component: the generator (the LLM).

## 📊 RAG Retriever Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                    Social Media Documents                           │
│                  (PostgreSQL Database)                              │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             ▼
                     ┌───────────────┐
                     │ Weekly Analysis│
                     │    Request     │
                     └───────┬────────┘
                             │
                ┌────────────┴────────────┐
                │                         │
         ┌──────▼──────┐          ┌──────▼──────┐
         │  Past Week  │          │Current Week │
         │             │          │(Never Cache)│
         └──────┬──────┘          └──────┬──────┘
                │                        │
         ┌──────▼──────┐                 │
         │ Check Cache │                 │
         └──────┬──────┘                 │
                │                        │
       ┌────────┴────────┐               │
       │                 │               │
  ┌────▼────┐      ┌─────▼───────────────▼──────┐
  │  Cache  │      │   TF-IDF Vectorization     │
  │   Hit   │      │                            │
  └────┬────┘      └─────────┬──────────────────┘
       │                     │
       │              ┌──────▼──────────────────┐
       │              │ Custom Stop Words       │
       │              │ Removal (307+ terms)    │
       │              └──────┬──────────────────┘
       │                     │
       │              ┌──────▼──────────────────┐
       │              │  NMF Topic Modeling     │
       │              │  (500 iter, NNDSVD)     │
       │              └──────┬──────────────────┘
       │                     │
       │              ┌──────▼──────────────────┐
       │              │  Topic Assignment &     │
       │              │  Probability Scores     │
       │              └──────┬──────────────────┘
       │                     │
       │              ┌──────▼──────────────────┐
       │              │ Store in Cache &        │
       │              │ weekly_trends_analysis  │
       │              └──────┬──────────────────┘
       │                     │
       └─────────────────────┤
                             │
                      ┌──────▼──────────────────┐
                      │  Display Topics with    │
                      │  Related Documents      │
                      └──────┬──────────────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
       ┌──────▼──────┐ ┌─────▼─────┐ ┌─────▼──────┐
       │   Export    │ │  Export   │ │    View    │
       │   Context   │ │   JSON    │ │  Database  │
       └──────┬──────┘ └───────────┘ └────────────┘
              │
       ┌──────▼──────────────────────┐
       │  Context Manager Page       │
       │  - Fetch Full Transcripts   │
       │  - Display in Cards         │
       │  - Copy Functionality       │
       └─────────────────────────────┘
```

### Flow Description

1. **Data Source**: Social Media documents stored in PostgreSQL (youtube_transcriptions_alt table)
2. **Analysis Pipeline**:
   - TF-IDF vectorization with custom multilingual stop words
   - NMF decomposition for topic discovery
   - Document-to-topic assignment with probability scores
3. **Caching Strategy**:
   - Past weeks: Cached in database for fast retrieval
   - Current week: Always calculated fresh (never cached)
4. **Output Options**:
   - **Context Manager**: View full transcripts for all documents in a topic
   - **JSON Export**: Download complete analysis results
   - **Database View**: Browse historical cached analyses

## 🚀 Features

### Core Capabilities
- **Weekly Trend Analysis** - Analyzes Social Media documents grouped by calendar weeks
- **Intelligent Caching** - Database-backed caching for improved performance
- **Real-Time Analysis** - Current week topics calculated live (never cached)
- **Export Functionality** - Download complete analysis results as JSON

### Technical Features
- TF-IDF vectorization with custom multilingual stop words (307+ terms)
- NMF algorithm with optimized convergence settings
- PostgreSQL database integration with Neon cloud hosting
- RESTful API endpoints for programmatic access
- Responsive Bootstrap UI with dark theme

## 📋 Prerequisites

- Python 3.11+
- PostgreSQL database (configured via `DATABASE_URL` environment variable)
- Required Python packages (see Installation)

## 🔧 Installation

### 1. Install Dependencies

The following packages are required:
```bash
# Core frameworks
flask
flask-sqlalchemy
gunicorn

# Database
psycopg2-binary
sqlalchemy

# Machine Learning & NLP
scikit-learn
numpy
pandas

# Validation
email-validator
werkzeug
```

### 2. Environment Variables

Set the following environment variables:
```bash
DATABASE_URL=postgresql://...  # Neon PostgreSQL connection string
SESSION_SECRET=your-secret-key  # Flask session secret
```

### 3. Database Setup

The application automatically creates the required tables on startup:
- `youtube_transcriptions_alt` - Social Media document data
- `trends_cache` - Cached analysis results
- `weekly_trends_analysis` - Document-topic assignments

## 🎮 Usage

### Starting the Application

```bash
gunicorn --bind 0.0.0.0:5000 --reuse-port --reload main:app
```

The application will be available at `http://localhost:5000`

### Web Interface

Navigate through the menu:
- **NMF** - Main analysis page using Non-negative Matrix Factorization
- **K-means** - Alternative clustering page (implementation coming soon)

### Analysis Configuration

1. **Number of Topics** (1-80) - How many distinct topics to discover
2. **Max Features** (10-50000) - Maximum vocabulary size for TF-IDF
3. **Start Year** - Year to begin weekly analysis
4. **Start Week** (1-53) - ISO week number to start from

### Key Actions

- **Start Analysis** - Run weekly trend analysis from specified week
- **View Database** - Browse cached weekly analysis results
- **View Current Week** - Calculate current week topics (always fresh)
- **Clear Cache** - Remove cached results for fresh calculations
- **Export Context** - Download topic data (functionality coming soon)

## 🔌 API Endpoints

### Social Media Weekly Analysis
```bash
POST /api/analyze-youtube-weekly
{
  "n_topics": 20,
  "max_features": 5000,
  "start_week": 34,
  "start_year": 2025
}
```

### Current Week Analysis (Not Cached)
```bash
POST /api/analyze-current-week
{
  "n_topics": 20,
  "max_features": 5000
}
```

### Regular Analysis
```bash
POST /api/analyze
{
  "n_topics": 20,
  "max_features": 5000,
  "max_documents": 1000
}
```

### Utility Endpoints
- `GET /api/database-records` - Fetch cached weekly analysis
- `POST /api/clear-cache` - Clear analysis cache
- `GET /api/health` - Health check endpoint
- `GET /api/test` - API test and documentation endpoint

## 🧠 Algorithm Details

### NMF (Non-negative Matrix Factorization)

**Configuration:**
- Max iterations: 500
- Initialization: NNDSVD (Nonnegative Double Singular Value Decomposition)
- Solver: Multiplicative Update (MU)
- Document frequency: min_df=2, max_df=0.95

**Stop Words:** 307+ multilingual terms including:
- English function words
- German terms (das, der, die, ist, etc.)
- Portuguese terms (não, está, para, etc.)
- Spanish terms (el, la, que, etc.)
- Content-specific terms (interview, sponsored, episode, etc.)
- Years (2024, 2025)
- Common names and business terms

### Caching Strategy

**Past Weeks:** Cached in database for fast retrieval
**Current Week:** Never cached - always calculated fresh to reflect latest data

## 📊 Data Models

### YouTubeTranscription
- Document metadata (ID, title, channel)
- Document text
- Engagement metrics (views, likes, comments)
- Upload timestamp
- Week assignment for trend analysis

### TrendsCache
- Cached analysis results
- Week key and parameters
- JSON-encoded topic data
- Timestamp

### WeeklyTrendsAnalysis
- Document-to-topic assignments
- Probability scores
- Week and topic identifiers

## 🗂️ Project Structure

```
├── main.py                 # Application entry point
├── app.py                  # Flask app initialization
├── routes.py               # API routes and endpoints
├── models.py               # Database models
├── topic_analyzer.py       # NMF topic modeling logic
├── templates/              # HTML templates
│   ├── index.html         # NMF analysis page (main)
│   └── kmeans.html        # K-means page (coming soon)
└── static/                 # JavaScript files
    ├── app.js             # NMF page logic
    └── kmeans.js          # K-means page logic (placeholder)
```

## 🔐 Security

- Session secrets managed via environment variables
- Database credentials stored in `DATABASE_URL`
- Production database access restricted to development environment
- ProxyFix middleware for proper header handling

## 📈 Performance

- Connection pooling with 300-second recycle
- Pre-ping health checks for stale connections
- Intelligent weekly caching system
- Optimized NMF convergence settings

## 🛠️ Development

### Debug Mode
Debug mode is enabled by default. Use `logging.basicConfig(level=logging.DEBUG)` for detailed logs.

### Extending Analysis
1. Add new data models in `models.py`
2. Create API routes in `routes.py`
3. Build UI templates in `templates/`
4. Implement client-side logic in `static/`

## 📝 License

This project is proprietary software.

## 🤝 Support

For issues or questions, please contact the development team.

## 🎯 Roadmap

- [ ] Complete K-means clustering implementation
- [ ] Implement Export Context functionality
- [ ] Add real-time data ingestion
- [ ] Implement user authentication
- [ ] Add data visualization dashboards
- [ ] Multi-language support for UI
