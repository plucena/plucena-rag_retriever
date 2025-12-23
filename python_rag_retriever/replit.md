# RAG Retriever

## Overview

A Flask-based web application that performs topic modeling analysis on Social Media documents (YouTube transcriptions). The system uses Natural Language Processing (NLP) techniques, specifically TF-IDF vectorization and Non-negative Matrix Factorization (NMF), to discover and analyze trending topics stored in a PostgreSQL database.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Backend Architecture
- **Framework**: Flask web framework with SQLAlchemy ORM for database interactions
- **Database**: PostgreSQL hosted on Neon (cloud database service) with connection pooling and SSL
- **Topic Modeling**: scikit-learn implementation using TF-IDF vectorization and NMF decomposition
- **Data Processing**: pandas and numpy for data manipulation and analysis

### Frontend Architecture
- **UI Framework**: Bootstrap with dark theme for responsive design
- **JavaScript**: Vanilla JavaScript for API interactions and dynamic content updates
- **Templates**: Jinja2 templating engine for server-side rendering
- **Icons**: Font Awesome for visual elements
- **Export Functionality**: JSON export with complete analysis results including video URLs and topic assignments

### Data Model
- **YouTubeTranscription Model**: Stores document metadata including transcripts, titles, channel information, engagement metrics (views, likes, comments), and temporal data
- **TrendsCache Model**: Stores cached analysis results for weekly trend analysis with database-based caching
- **Database Schema**: Uses 'youtube_transcriptions_alt' table for document storage and 'trends' table for cache, plus 'weekly_trends_analysis' for topic assignments

### API Design
- **RESTful Endpoints**: JSON-based API for topic analysis requests on Social Media documents
- **Weekly Trend Analysis**: Weekly analysis endpoint (/api/analyze-youtube-weekly) with intelligent database caching
- **Current Week Analysis**: Live current week analysis endpoint (/api/analyze-current-week) - never cached for real-time data
- **Parameter Validation**: Server-side validation for analysis parameters (topic count, feature limits, document limits)
- **Error Handling**: Comprehensive error responses with appropriate HTTP status codes
- **Content Integration**: Each topic includes related documents with URLs and confidence scores for direct access
- **Weekly Analysis Caching**: Intelligent database caching system - caches results for past weeks while keeping current week fresh
- **Context Manager**: Export Context feature (/context) displays full transcripts for all documents in a topic with copy functionality

### Topic Analysis Pipeline
- **Text Preprocessing**: TF-IDF vectorization with English stop words + 297 custom multilingual stop words removal and bigram support
- **Topic Extraction**: NMF algorithm with improved convergence settings (500 iterations, nndsvd initialization, multiplicative update solver)
- **Feature Engineering**: Configurable max features (10-5000), document frequency filtering, and n-gram analysis
- **Stop Words**: Custom list includes years (2024, 2025), common names, business terms, URL protocols (https), content-specific terms (interview, sponsored, episode sponsored), and multilingual function words (English, German, Portuguese, Spanish) - currently 307 terms total
- **Content Grouping**: Each topic automatically includes related content (videos/tweets/episodes/posts) sorted by confidence score with direct platform links

### Security and Configuration
- **Environment Variables**: Database credentials and session secrets managed via environment variables
- **Session Management**: Flask session handling with configurable secret keys
- **Proxy Handling**: ProxyFix middleware for proper header handling in production deployments

## External Dependencies

### Database Services
- **Neon PostgreSQL**: Cloud-hosted PostgreSQL database with SSL connections and connection pooling

### Python Libraries
- **Flask**: Web framework and routing
- **SQLAlchemy**: Database ORM and query builder
- **scikit-learn**: Machine learning library for TF-IDF and NMF algorithms
- **pandas**: Data manipulation and analysis
- **numpy**: Numerical computing support

### Frontend Libraries
- **Bootstrap 5.3**: CSS framework for responsive UI components
- **Font Awesome 6.0**: Icon library for visual elements
- **JavaScript Fetch API**: HTTP client for backend communication

### Development Tools
- **Werkzeug**: WSGI utilities and development server
- **Python Logging**: Built-in logging for debugging and monitoring