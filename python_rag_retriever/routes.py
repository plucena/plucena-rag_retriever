from flask import render_template, request, jsonify
from app import app, db
from topic_analyzer import TopicAnalyzer
import logging
import os
import json
import datetime
import hashlib
import uuid
from sqlalchemy import text

# Import models with error handling
try:
    from models import YouTubeTranscription
    MODELS_AVAILABLE = True
    YOUTUBE_MODEL = YouTubeTranscription
    logging.info("Successfully imported models: YouTubeTranscription")
except ImportError as e:
    logging.error(f"Failed to import models: {e}")
    MODELS_AVAILABLE = False
    YOUTUBE_MODEL = None

def get_current_week_info():
    """Get current year and week number"""
    now = datetime.datetime.now()
    year, week, _ = now.isocalendar()
    return year, week

def generate_cache_key(week_key, n_topics, max_features):
    """Generate a unique cache key based on parameters"""
    params_str = f"{week_key}_{n_topics}_{max_features}"
    return hashlib.md5(params_str.encode()).hexdigest()

def upsert_weekly_trends_to_db(analysis_results, analysis_parameters):
    """
    Upsert weekly trends analysis results to the weekly_trends_analysis table
    Gracefully handles missing table or columns
    """
    try:
        # First check if table exists
        table_check = text("""
            SELECT COUNT(*) FROM information_schema.tables 
            WHERE table_name = 'weekly_trends_analysis' 
            AND table_schema = 'public'
        """)
        table_exists = db.session.execute(table_check).scalar()
        
        if not table_exists:
            logging.info("weekly_trends_analysis table not found in current database - skipping save")
            return
        
        # Get existing columns to build dynamic query
        columns_query = text("""
            SELECT column_name FROM information_schema.columns 
            WHERE table_name = 'weekly_trends_analysis' 
            AND table_schema = 'public'
            ORDER BY ordinal_position
        """)
        result = db.session.execute(columns_query)
        existing_columns = [row[0] for row in result]
        
        if not existing_columns:
            logging.info("No columns found in weekly_trends_analysis table - skipping save")
            return
        
        logging.info(f"Found weekly_trends_analysis table with columns: {existing_columns}")
        
        analysis_id = str(uuid.uuid4())[:8] + "_" + datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        
        # Extract summary data
        summary = analysis_results.get('summary', {})
        weekly_results = analysis_results.get('weekly_results', {})
        
        # Prepare batch insert data - only use existing columns
        insert_records = []
        
        for week_key, week_data in weekly_results.items():
            if not week_data.get('success', False):
                continue
                
            week_video_count = week_data.get('video_count', 0)
            document_assignments = week_data.get('document_assignments', [])
            
            for doc in document_assignments:
                # Build record with only available columns
                record = {}
                
                # Core analysis data (adapt based on available columns)
                if 'analysis_id' in existing_columns:
                    record['analysis_id'] = analysis_id
                elif 'analysis_run_id' in existing_columns:
                    record['analysis_run_id'] = analysis_id
                if 'n_topics' in existing_columns:
                    record['n_topics'] = analysis_parameters.get('n_topics', 5)
                if 'max_features' in existing_columns:
                    record['max_features'] = analysis_parameters.get('max_features', 1000)
                if 'start_week' in existing_columns:
                    record['start_week'] = analysis_parameters.get('start_week', 34)
                if 'start_year' in existing_columns:
                    record['start_year'] = analysis_parameters.get('start_year', 2025)
                
                # Week data
                if 'week_key' in existing_columns:
                    record['week_key'] = week_key
                if 'week_success' in existing_columns:
                    record['week_success'] = True
                if 'week_video_count' in existing_columns:
                    record['week_video_count'] = week_video_count
                
                # Video data
                if 'video_id' in existing_columns:
                    record['video_id'] = doc.get('video_id', '')
                if 'video_url' in existing_columns:
                    record['video_url'] = doc.get('url', '')
                if 'video_title' in existing_columns:
                    record['video_title'] = doc.get('title', '')
                if 'video_summary' in existing_columns:
                    record['video_summary'] = doc.get('summary', '')
                
                # Topic analysis results
                if 'assigned_topic' in existing_columns:
                    record['assigned_topic'] = doc.get('assigned_topic', 0)
                if 'topic_probability' in existing_columns:
                    record['topic_probability'] = float(doc.get('topic_probability', 0.0))
                if 'all_topic_probabilities' in existing_columns:
                    record['all_topic_probabilities'] = json.dumps(doc.get('all_topic_probabilities', []))
                
                # Summary statistics
                if 'total_weeks' in existing_columns:
                    record['total_weeks'] = summary.get('total_weeks', 0)
                if 'successful_weeks' in existing_columns:
                    record['successful_weeks'] = summary.get('successful_weeks', 0)
                if 'total_videos' in existing_columns:
                    record['total_videos'] = summary.get('total_videos', 0)
                if 'week_range' in existing_columns:
                    record['week_range'] = summary.get('week_range', '')
                if 'full_response' in existing_columns:
                    record['full_response'] = json.dumps(analysis_results)
                
                if record:  # Only add if we have some data
                    insert_records.append(record)
        
        if not insert_records:
            logging.info("No valid weekly analysis records to save to database")
            return
        
        # Build dynamic insert statement based on available columns
        column_names = list(insert_records[0].keys())
        columns_str = ', '.join(column_names)
        values_str = ', '.join([f':{col}' for col in column_names])
        
        # Use simple insert - let the database handle any duplicate constraints
        upsert_sql = text(f"""
            INSERT INTO weekly_trends_analysis ({columns_str})
            VALUES ({values_str})
        """)
        
        # Execute batch insert efficiently
        for record in insert_records:
            db.session.execute(upsert_sql, record)
        
        db.session.commit()
        logging.info(f"Successfully saved {len(insert_records)} weekly analysis records to database")
        
    except Exception as e:
        db.session.rollback()
        logging.error(f"Error saving weekly trends to database: {str(e)}")
        # Don't raise the exception - let the analysis continue even if DB save fails

def is_current_week(week_key):
    """Check if the given week is the current week"""
    current_year, current_week = get_current_week_info()
    current_week_key = f"{current_year}-W{current_week:02d}"
    return week_key == current_week_key

def load_from_cache(cache_type, week_key, n_topics, max_features):
    """Load analysis results from database cache if available"""
    if is_current_week(week_key):
        return None  # Never cache current week
    
    try:
        from models import TrendsCache
        
        # Generate cache key
        cache_key = generate_cache_key(week_key, n_topics, max_features)
        
        # Query database for cached results
        cached_entry = TrendsCache.query.filter_by(
            cache_type=cache_type,
            week_key=week_key,
            cache_key=cache_key
        ).first()
        
        if cached_entry:
            logging.info(f"Loading cached {cache_type} results for week {week_key} from database")
            return json.loads(cached_entry.results)
        
        return None
    except Exception as e:
        logging.error(f"Error loading cache from database: {str(e)}")
        return None

def save_to_cache(cache_type, week_key, n_topics, max_features, results):
    """Save analysis results to database cache"""
    if is_current_week(week_key):
        return  # Never cache current week
    
    try:
        from models import TrendsCache
        
        # Clean results to ensure JSON serialization works
        import math
        
        def clean_for_json(obj):
            """Recursively clean object for JSON serialization"""
            if isinstance(obj, dict):
                return {k: clean_for_json(v) for k, v in obj.items()}
            elif isinstance(obj, list):
                return [clean_for_json(item) for item in obj]
            elif isinstance(obj, float):
                if math.isnan(obj) or math.isinf(obj):
                    return 0.0  # Replace NaN/Inf with 0
                return obj
            else:
                return obj
        
        cleaned_results = clean_for_json(results)
        
        # Generate cache key
        cache_key = generate_cache_key(week_key, n_topics, max_features)
        
        # Check if cache already exists
        existing_cache = TrendsCache.query.filter_by(
            cache_type=cache_type,
            week_key=week_key,
            cache_key=cache_key
        ).first()
        
        if existing_cache:
            # Update existing cache
            existing_cache.results = json.dumps(cleaned_results, ensure_ascii=False)
            existing_cache.created_at = datetime.datetime.utcnow()
        else:
            # Create new cache entry
            new_cache = TrendsCache(
                cache_type=cache_type,
                week_key=week_key,
                cache_key=cache_key,
                n_topics=n_topics,
                max_features=max_features,
                results=json.dumps(cleaned_results, ensure_ascii=False)
            )
            db.session.add(new_cache)
        
        db.session.commit()
        logging.info(f"Cached {cache_type} results for week {week_key} saved to database")
    except Exception as e:
        db.session.rollback()
        logging.error(f"Error saving cache to database: {str(e)}")

@app.route('/')
def index():
    """Main page for the topic modeling interface"""
    try:
        # Get total count of available transcriptions
        total_transcriptions = YOUTUBE_MODEL.get_transcription_count() if YOUTUBE_MODEL else 0
        return render_template('index.html', total_transcriptions=total_transcriptions)
    except Exception as e:
        logging.error(f"Error loading index page: {str(e)}")
        return render_template('index.html', total_transcriptions=0, error="Database connection error")

@app.route('/kmeans')
def kmeans():
    """K-means clustering page - no implementation yet"""
    try:
        # Get total count of available transcriptions
        total_transcriptions = YOUTUBE_MODEL.get_transcription_count() if YOUTUBE_MODEL else 0
        return render_template('kmeans.html', total_transcriptions=total_transcriptions)
    except Exception as e:
        logging.error(f"Error loading kmeans page: {str(e)}")
        return render_template('kmeans.html', total_transcriptions=0, error="Database connection error")

@app.route('/ideas')
def ideas():
    """Display all content ideas from the database"""
    try:
        from models import ContentIdeas
        
        # Get all content ideas ordered by generation date (newest first)
        all_ideas = ContentIdeas.query.order_by(ContentIdeas.generateddate.desc()).all()
        
        logging.info(f"Found {len(all_ideas)} content ideas in database")
        
        return render_template('ideas.html', ideas=all_ideas, total_ideas=len(all_ideas))
    except Exception as e:
        logging.error(f"Error loading ideas page: {str(e)}")
        return render_template('ideas.html', ideas=[], total_ideas=0, error=str(e))

@app.route('/context')
def context_manager():
    """Context Manager page - displays full transcripts for videos in a topic"""
    try:
        topic_id = request.args.get('topic_id', type=int)
        week_key = request.args.get('week_key', '')
        
        if not topic_id or not week_key:
            return render_template('context.html', error="Missing topic_id or week_key parameters", documents=[], keywords=[], unique_channels=[])
        
        # Fetch keywords for this topic from TrendsCache
        from models import TrendsCache
        keywords = []
        
        try:
            cache_entry = TrendsCache.query.filter_by(
                cache_type='youtube',
                week_key=week_key
            ).first()
            
            if cache_entry:
                import json
                results = json.loads(cache_entry.results)
                # Find the specific topic
                for topic in results.get('topics', []):
                    if topic.get('topic_id') == topic_id:
                        keywords = topic.get('keywords', [])
                        # Handle both string and object keywords
                        if keywords and isinstance(keywords[0], dict):
                            keywords = [k.get('word', k) for k in keywords]
                        break
        except Exception as e:
            logging.error(f"Error fetching keywords: {str(e)}")
        
        # Fetch video IDs for this topic from weekly_trends_analysis table
        table_check = text("""
            SELECT COUNT(*) FROM information_schema.tables 
            WHERE table_name = 'weekly_trends_analysis' 
            AND table_schema = 'public'
        """)
        has_weekly_table = db.session.execute(table_check).scalar()
        
        documents = []
        
        if has_weekly_table:
            # Get video IDs assigned to this topic
            query = text("""
                SELECT DISTINCT video_id, topic_probability
                FROM weekly_trends_analysis 
                WHERE week_key = :week_key 
                AND assigned_topic = :topic_id
                ORDER BY topic_probability DESC
            """)
            rows = db.session.execute(query, {"week_key": week_key, "topic_id": topic_id}).mappings().all()
            
            video_ids = [row['video_id'] for row in rows]
            
            if video_ids:
                # Fetch full transcripts from youtube_transcriptions_alt
                placeholders = ','.join([f':vid_{i}' for i in range(len(video_ids))])
                transcript_query = text(f"""
                    SELECT video_id, title, transcript, upload_date, channel_name
                    FROM youtube_transcriptions_alt 
                    WHERE video_id IN ({placeholders})
                    AND transcript IS NOT NULL
                    ORDER BY upload_date DESC
                """)
                
                params = {f'vid_{i}': vid for i, vid in enumerate(video_ids)}
                transcript_rows = db.session.execute(transcript_query, params).mappings().all()
                
                # Build documents list
                for row in transcript_rows:
                    documents.append({
                        'video_id': row['video_id'],
                        'title': row['title'] or row['video_id'],
                        'channel_name': row['channel_name'] if row['channel_name'] else 'Unknown',
                        'transcript': row['transcript'],
                        'url': f"https://youtube.com/watch?v={row['video_id']}",
                        'created_time': row['upload_date']
                    })
        
        # Calculate total character count
        total_chars = sum(len(doc['transcript']) for doc in documents) if documents else 0
        
        # Extract unique channel names
        unique_channels = sorted(set(doc['channel_name'] for doc in documents if doc.get('channel_name')))
        
        return render_template('context.html', 
                             documents=documents, 
                             topic_id=topic_id, 
                             week_key=week_key,
                             keywords=keywords,
                             unique_channels=unique_channels,
                             total_chars=total_chars,
                             error=None if documents else "No documents found for this topic")
    except Exception as e:
        logging.error(f"Error loading context page: {str(e)}")
        return render_template('context.html', documents=[], keywords=[], unique_channels=[], error=f"Error: {str(e)}")

@app.route('/article-ideas')
def article_ideas():
    """Article Ideas page - generates 10 article ideas based on topic context"""
    try:
        topic_id = request.args.get('topic_id', type=int)
        week_key = request.args.get('week_key', '')
        
        if not topic_id or not week_key:
            return render_template('article_ideas.html', error="Missing topic_id or week_key parameters", documents=[], keywords=[], unique_channels=[])
        
        # Fetch keywords for this topic from TrendsCache
        from models import TrendsCache
        keywords = []
        
        try:
            cache_entry = TrendsCache.query.filter_by(
                cache_type='youtube',
                week_key=week_key
            ).first()
            
            if cache_entry:
                import json
                results = json.loads(cache_entry.results)
                # Find the specific topic
                for topic in results.get('topics', []):
                    if topic.get('topic_id') == topic_id:
                        keywords = topic.get('keywords', [])
                        # Handle both string and object keywords
                        if keywords and isinstance(keywords[0], dict):
                            keywords = [k.get('word', k) for k in keywords]
                        break
        except Exception as e:
            logging.error(f"Error fetching keywords: {str(e)}")
        
        # Fetch video IDs for this topic from weekly_trends_analysis table
        table_check = text("""
            SELECT COUNT(*) FROM information_schema.tables 
            WHERE table_name = 'weekly_trends_analysis' 
            AND table_schema = 'public'
        """)
        has_weekly_table = db.session.execute(table_check).scalar()
        
        documents = []
        
        if has_weekly_table:
            # Get video IDs assigned to this topic
            query = text("""
                SELECT DISTINCT video_id, topic_probability
                FROM weekly_trends_analysis 
                WHERE week_key = :week_key 
                AND assigned_topic = :topic_id
                ORDER BY topic_probability DESC
            """)
            rows = db.session.execute(query, {"week_key": week_key, "topic_id": topic_id}).mappings().all()
            
            video_ids = [row['video_id'] for row in rows]
            
            if video_ids:
                # Fetch full transcripts from youtube_transcriptions_alt
                placeholders = ','.join([f':vid_{i}' for i in range(len(video_ids))])
                transcript_query = text(f"""
                    SELECT video_id, title, transcript, upload_date, channel_name
                    FROM youtube_transcriptions_alt 
                    WHERE video_id IN ({placeholders})
                    AND transcript IS NOT NULL
                    ORDER BY upload_date DESC
                """)
                
                params = {f'vid_{i}': vid for i, vid in enumerate(video_ids)}
                transcript_rows = db.session.execute(transcript_query, params).mappings().all()
                
                # Build documents list
                for row in transcript_rows:
                    documents.append({
                        'video_id': row['video_id'],
                        'title': row['title'] or row['video_id'],
                        'channel_name': row['channel_name'] if row['channel_name'] else 'Unknown',
                        'transcript': row['transcript'],
                        'url': f"https://youtube.com/watch?v={row['video_id']}",
                        'created_time': row['upload_date']
                    })
        
        # Calculate total character count
        total_chars = sum(len(doc['transcript']) for doc in documents) if documents else 0
        
        # Extract unique channel names
        unique_channels = sorted(set(doc['channel_name'] for doc in documents if doc.get('channel_name')))
        
        return render_template('article_ideas.html', 
                             documents=documents, 
                             topic_id=topic_id, 
                             week_key=week_key,
                             keywords=keywords,
                             unique_channels=unique_channels,
                             total_chars=total_chars,
                             error=None if documents else "No documents found for this topic")
    except Exception as e:
        logging.error(f"Error loading article ideas page: {str(e)}")
        return render_template('article_ideas.html', documents=[], keywords=[], unique_channels=[], error=f"Error: {str(e)}")

@app.route('/api/database-records')
def database_records():
    """Fetch saved weekly analysis records combining TrendsCache keywords with weekly_trends_analysis videos"""
    try:
        from models import TrendsCache
        
        # Check if weekly_trends_analysis table exists
        table_check = text("""
            SELECT COUNT(*) FROM information_schema.tables 
            WHERE table_name = 'weekly_trends_analysis' 
              AND table_schema = 'public'
        """)
        has_weekly_table = db.session.execute(table_check).scalar()
        
        # Get video assignments grouped by topic if table exists
        video_assignments_by_week = {}
        all_weeks = set()
        
        if has_weekly_table:
            query = text("""
                SELECT wta.week_key, wta.video_id, wta.assigned_topic, wta.topic_probability, yt.channel_name
                FROM weekly_trends_analysis wta
                LEFT JOIN youtube_transcriptions_alt yt ON wta.video_id = yt.video_id
                ORDER BY wta.week_key DESC, wta.assigned_topic, wta.topic_probability DESC
            """)
            rows = db.session.execute(query).mappings().all()
            
            for row in rows:
                week_key = row['week_key']
                topic_id = row['assigned_topic']
                all_weeks.add(week_key)
                
                if week_key not in video_assignments_by_week:
                    video_assignments_by_week[week_key] = {}
                
                if topic_id not in video_assignments_by_week[week_key]:
                    video_assignments_by_week[week_key][topic_id] = []
                
                video_assignments_by_week[week_key][topic_id].append({
                    'video_id': row['video_id'],
                    'url': row['video_id'],
                    'channel_name': row['channel_name'] if row['channel_name'] else 'Unknown',
                    'probability': float(row['topic_probability']) if row['topic_probability'] else 0
                })
        
        # Get current week to exclude it (current week doesn't have cached keywords)
        from datetime import datetime
        now = datetime.now()
        year, week, _ = now.isocalendar()
        current_week_key = f'{year}-W{week:02d}'
        
        # Get cached analyses with keywords for weeks that have them
        cached_records = TrendsCache.query.order_by(TrendsCache.week_key.desc()).all()
        cached_weeks = {record.week_key: record for record in cached_records}
        
        # Build analyses for ALL weeks EXCEPT current week (from video assignments)
        analyses = []
        for week_key in sorted(all_weeks, reverse=True):
            # Skip current week - it doesn't have cached keywords
            if week_key == current_week_key:
                logging.info(f"Skipping current week {week_key} from database view")
                continue
            try:
                topics = []
                cache_type = None
                n_topics = None
                max_features = None
                created_at = None
                
                # If this week has cached keywords, use them
                if week_key in cached_weeks:
                    record = cached_weeks[week_key]
                    results = json.loads(record.results) if isinstance(record.results, str) else record.results
                    topics = results.get('topics', []) if results else []
                    cache_type = record.cache_type
                    n_topics = record.n_topics
                    max_features = record.max_features
                    created_at = record.created_at.isoformat() if record.created_at else None
                    
                    # Add videos to each topic
                    week_videos_by_topic = video_assignments_by_week.get(week_key, {})
                    for topic in topics:
                        topic_id = topic.get('topic_id', 0)
                        topic['related_videos'] = week_videos_by_topic.get(topic_id, [])
                else:
                    # No cached keywords - create topics from video assignments only
                    week_videos_by_topic = video_assignments_by_week.get(week_key, {})
                    for topic_id, videos in week_videos_by_topic.items():
                        topics.append({
                            'topic_id': topic_id,
                            'keywords': [],
                            'related_videos': videos
                        })
                
                analysis = {
                    'cache_type': cache_type or 'unknown',
                    'week_key': week_key,
                    'n_topics': n_topics,
                    'max_features': max_features,
                    'created_at': created_at,
                    'topics': topics
                }
                analyses.append(analysis)
                
            except Exception as e:
                logging.error(f"Error processing week {week_key}: {str(e)}")
                continue
        
        return jsonify({
            "success": True, 
            "count": len(analyses), 
            "analyses": analyses
        })
        
    except Exception as e:
        logging.error(f"Error fetching database records: {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 500

@app.route('/api/analyze', methods=['POST'])
def analyze_topics():
    """API endpoint to perform topic analysis"""
    try:
        # Get parameters from request
        data = request.get_json()
        n_topics = data.get('n_topics', 5)
        max_features = data.get('max_features', 1000)
        limit = data.get('limit', 100)
        
        # Validate parameters
        if not isinstance(n_topics, int) or n_topics < 1 or n_topics > 50:
            return jsonify({'error': 'Number of topics must be between 1 and 50'}), 400
        
        if not isinstance(max_features, int) or max_features < 10 or max_features > 50000:
            return jsonify({'error': 'Max features must be between 10 and 50000'}), 400
            
        if not isinstance(limit, int) or limit < 10 or limit > 20000:
            return jsonify({'error': 'Limit must be between 10 and 20000'}), 400
        
        # Fetch transcriptions from database
        transcriptions = YOUTUBE_MODEL.get_transcriptions(limit=limit)
        
        if not transcriptions:
            return jsonify({'error': 'No transcriptions found in database'}), 404
        
        if len(transcriptions) < n_topics:
            return jsonify({'error': f'Not enough transcriptions ({len(transcriptions)}) for {n_topics} topics'}), 400
        
        # Initialize topic analyzer
        analyzer = TopicAnalyzer(
            n_topics=n_topics,
            max_features=max_features,
            max_df=0.95,
            min_df=2
        )
        
        # Prepare data for analysis
        texts = [t.transcription for t in transcriptions]
        video_ids = [t.videoid for t in transcriptions]
        urls = [t.url for t in transcriptions]
        titles = [f"Video {t.videoid}" for t in transcriptions]  # Use video ID as title since there's no title field
        summaries = [t.summary for t in transcriptions]  # Include summaries
        
        # Perform topic modeling
        results = analyzer.analyze_topics(texts, video_ids, titles, urls, summaries)
        
        return jsonify(results)
        
    except Exception as e:
        logging.error(f"Error in topic analysis: {str(e)}")
        return jsonify({'error': f'Analysis failed: {str(e)}'}), 500

@app.route('/api/health')
def health_check():
    """Health check endpoint"""
    try:
        # Test database connection
        count = YOUTUBE_MODEL.get_transcription_count() if YOUTUBE_MODEL else 0
        return jsonify({
            'status': 'healthy',
            'database': 'connected',
            'transcription_count': count
        })
    except Exception as e:
        logging.error(f"Health check failed: {str(e)}")
        return jsonify({
            'status': 'unhealthy',
            'database': 'disconnected',
            'error': str(e)
        }), 500

@app.route('/api/clear-cache', methods=['POST'])
def clear_cache():
    """API endpoint to clear all cached analysis results from database"""
    try:
        from models import TrendsCache
        
        # Count records before deletion
        total_records = TrendsCache.query.count()
        
        # Get breakdown by cache type
        cache_types = ['youtube', 'tweets', 'podcasts', 'tiktok']
        cleared_details = []
        
        for cache_type in cache_types:
            count = TrendsCache.query.filter_by(cache_type=cache_type).count()
            if count > 0:
                TrendsCache.query.filter_by(cache_type=cache_type).delete()
                cleared_details.append(f"{cache_type}: {count} records")
        
        db.session.commit()
        logging.info(f"Cleared {total_records} cache records from database")
        
        return jsonify({
            'success': True,
            'message': f'Cache cleared successfully. Removed {total_records} cached records from database.',
            'cleared_details': cleared_details
        })
        
    except Exception as e:
        db.session.rollback()
        logging.error(f"Error clearing cache: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Failed to clear cache: {str(e)}'
        }), 500

@app.route('/api/analyze-youtube-weekly', methods=['POST'])
def analyze_youtube_topics_weekly():
    """API endpoint to perform weekly topic analysis on YouTube videos from 2025 Week 34 onwards"""
    if not MODELS_AVAILABLE:
        return jsonify({'error': 'YouTube model not available'}), 500
        
    try:
        # Get parameters from request
        data = request.get_json()
        n_topics = data.get('n_topics', 5)
        max_features = data.get('max_features', 1000)
        start_week = data.get('start_week', 34)
        start_year = data.get('start_year', 2025)
        
        # Validate parameters
        if not isinstance(n_topics, int) or n_topics < 1 or n_topics > 80:
            return jsonify({'error': 'Number of topics must be between 1 and 80'}), 400
        
        if not isinstance(max_features, int) or max_features < 10 or max_features > 50000:
            return jsonify({'error': 'Max features must be between 10 and 50000'}), 400
            
        if not isinstance(start_week, int) or start_week < 1 or start_week > 53:
            return jsonify({'error': 'Start week must be between 1 and 53'}), 400
            
        if not isinstance(start_year, int) or start_year < 2020 or start_year > 2030:
            return jsonify({'error': 'Start year must be between 2020 and 2030'}), 400
        
        # Fetch YouTube videos grouped by weeks
        weekly_videos = YOUTUBE_MODEL.get_videos_by_weeks(start_week=start_week, start_year=start_year)
        
        if not weekly_videos:
            return jsonify({
                'success': True,
                'message': 'No YouTube videos found for the specified period',
                'weekly_results': {},
                'week_range': f"{start_year}-W{start_week:02d} to current week",
                'total_weeks': 0
            })
        
        # Analyze each week separately
        weekly_results = {}
        successful_weeks = 0
        
        for week_key, videos in weekly_videos.items():
            if not videos or len(videos) < 2:  # Need at least 2 videos for analysis
                weekly_results[week_key] = {
                    'success': False,
                    'message': f'Not enough videos ({len(videos)}) for analysis',
                    'video_count': len(videos)
                }
                continue
            
            # Adjust n_topics based on available videos
            week_topics = min(n_topics, len(videos) // 2)  # Max half the number of videos
            week_topics = max(1, week_topics)  # At least 1 topic
            
            # Always check cache first - use cached results when available  
            cached_result = load_from_cache("youtube", week_key, week_topics, max_features)
            if cached_result is not None:
                logging.info(f"Loading cached YouTube results for week {week_key}")
                weekly_results[week_key] = cached_result
                if cached_result.get('success'):
                    successful_weeks += 1
                continue
            
            # If no cache exists, perform analysis (but prioritize caching for past weeks)
            try:
                logging.info(f"Performing fresh YouTube analysis for week {week_key}")
                
                # Smart topic adjustment based on dataset size to prevent crashes
                if len(videos) > 5000:
                    # For very large datasets, cap topics to prevent memory issues
                    week_topics = min(week_topics, 50)
                    logging.info(f"Large dataset detected ({len(videos)} videos), limiting to {week_topics} topics")
                elif len(videos) > 2000:
                    # For medium datasets, moderate restriction
                    week_topics = min(week_topics, 50)
                    logging.info(f"Medium dataset detected ({len(videos)} videos), limiting to {week_topics} topics")
                
                # Initialize topic analyzer for this week
                analyzer = TopicAnalyzer(
                    n_topics=week_topics,
                    max_features=min(max_features, 2000),  # Limit features for stability
                    max_df=0.95,
                    min_df=max(2, len(videos) // 1000)  # Dynamic min_df based on dataset size
                )
                
                # Prepare data for analysis with validation
                texts = []
                video_ids = []
                urls = []
                titles = []
                summaries = []
                
                for v in videos:
                    # Validate transcription data
                    if hasattr(v, 'transcription') and v.transcription and isinstance(v.transcription, str):
                        texts.append(v.transcription)
                        video_ids.append(v.videoid if hasattr(v, 'videoid') else 'unknown')
                        urls.append(v.url if hasattr(v, 'url') else '')
                        titles.append(f"YouTube Video {v.videoid}" if hasattr(v, 'videoid') else "Unknown Video")
                        
                        # Safe summary creation
                        transcription = v.transcription.strip()
                        if len(transcription) > 100:
                            summaries.append(transcription[:100] + "...")
                        else:
                            summaries.append(transcription)
                
                if len(texts) < week_topics:
                    week_topics = max(1, len(texts) // 2)
                    logging.info(f"Adjusting topics to {week_topics} based on valid texts: {len(texts)}")
                
                logging.info(f"Processing {len(texts)} valid texts with {week_topics} topics")
                
                # Perform topic modeling for this week
                results = analyzer.analyze_topics(texts, video_ids, titles, urls, summaries)
                
                if results.get('success'):
                    week_result = {
                        'success': True,
                        'video_count': len(videos),
                        'topics_analyzed': week_topics,
                        'week_info': week_key,
                        'topics': results.get('topics', []),
                        'document_assignments': results.get('document_assignments', []),
                        'topic_statistics': results.get('topic_statistics', [])
                    }
                    weekly_results[week_key] = week_result
                    successful_weeks += 1
                    
                    # Save to cache (except current week)
                    save_to_cache("youtube", week_key, week_topics, max_features, week_result)
                else:
                    week_result = {
                        'success': False,
                        'message': results.get('error', 'Analysis failed'),
                        'video_count': len(videos)
                    }
                    weekly_results[week_key] = week_result
                    
            except MemoryError as mem_error:
                logging.error(f"Memory error analyzing week {week_key} with {len(videos)} videos: {str(mem_error)}")
                week_result = {
                    'success': False,
                    'message': f'Dataset too large for analysis ({len(videos)} videos). Try reducing topic count or use regular analysis.',
                    'video_count': len(videos)
                }
                weekly_results[week_key] = week_result
            except Exception as week_error:
                logging.error(f"Error analyzing week {week_key}: {str(week_error)}", exc_info=True)
                week_result = {
                    'success': False,
                    'message': f'Analysis failed: {str(week_error)[:200]}...' if len(str(week_error)) > 200 else str(week_error),
                    'video_count': len(videos)
                }
                weekly_results[week_key] = week_result
        
        # Calculate summary statistics
        total_weeks = len(weekly_videos)
        total_videos = sum(len(videos) for videos in weekly_videos.values())
        
        # Prepare response
        response_data = {
            'success': True,
            'weekly_results': weekly_results,
            'summary': {
                'total_weeks': total_weeks,
                'successful_weeks': successful_weeks,
                'total_videos': total_videos,
                'week_range': f"{start_year}-W{start_week:02d} to current week",
                'analysis_parameters': {
                    'n_topics': n_topics,
                    'max_features': max_features,
                    'start_week': start_week,
                    'start_year': start_year
                }
            }
        }
        
        # Save results to database (only if analysis was successful)
        if successful_weeks > 0:
            analysis_parameters = {
                'n_topics': n_topics,
                'max_features': max_features,
                'start_week': start_week,
                'start_year': start_year
            }
            upsert_weekly_trends_to_db(response_data, analysis_parameters)
        
        return jsonify(response_data)
        
    except MemoryError as mem_e:
        logging.error(f"Memory error in weekly YouTube analysis: {str(mem_e)}")
        return jsonify({
            'success': False,
            'error': 'Analysis failed due to insufficient memory. Dataset too large for current configuration.',
            'suggestion': 'Try using regular analysis with document limits, or reduce the number of topics.',
            'weekly_results': {}
        }), 500
    except Exception as e:
        logging.error(f"Error in weekly YouTube topic analysis: {str(e)}", exc_info=True)
        return jsonify({
            'success': False,
            'error': f'Weekly analysis failed: {str(e)[:300]}...' if len(str(e)) > 300 else str(e),
            'weekly_results': {}
        }), 500

@app.route('/api/analyze-current-week', methods=['POST'])
def analyze_current_week():
    """API endpoint to analyze current week's YouTube videos (not cached)"""
    if not MODELS_AVAILABLE:
        return jsonify({'error': 'YouTube model not available'}), 500
        
    try:
        # Get parameters from request
        data = request.get_json()
        n_topics = data.get('n_topics', 20)
        max_features = data.get('max_features', 5000)
        
        # Validate parameters
        if not isinstance(n_topics, int) or n_topics < 1 or n_topics > 80:
            return jsonify({'error': 'Number of topics must be between 1 and 80'}), 400
        
        if not isinstance(max_features, int) or max_features < 10 or max_features > 50000:
            return jsonify({'error': 'Max features must be between 10 and 50000'}), 400
        
        # Get current week info
        current_year, current_week = get_current_week_info()
        week_key = f"{current_year}-W{current_week:02d}"
        
        # Fetch current week's videos
        weekly_videos = YOUTUBE_MODEL.get_videos_by_weeks(start_week=current_week, start_year=current_year)
        
        if not weekly_videos or week_key not in weekly_videos:
            return jsonify({
                'success': False,
                'error': 'No videos found for current week',
                'week_key': week_key,
                'video_count': 0
            }), 404
        
        videos = weekly_videos[week_key]
        
        if len(videos) < 2:
            return jsonify({
                'success': False,
                'error': f'Not enough videos ({len(videos)}) for analysis',
                'week_key': week_key,
                'video_count': len(videos)
            }), 400
        
        # Adjust n_topics based on available videos
        adjusted_topics = min(n_topics, len(videos) // 2)
        adjusted_topics = max(1, adjusted_topics)
        
        logging.info(f"Analyzing current week {week_key} with {len(videos)} videos")
        
        # Initialize topic analyzer
        analyzer = TopicAnalyzer(
            n_topics=adjusted_topics,
            max_features=max_features,
            max_df=0.95,
            min_df=2
        )
        
        # Prepare documents
        documents = []
        video_metadata = []
        
        for video in videos:
            text_content = getattr(video, 'transcription', '') or ''
            if text_content.strip():
                documents.append(text_content)
                video_id = getattr(video, 'video_id', 'unknown')
                video_metadata.append({
                    'video_id': video_id,
                    'title': getattr(video, 'video_title', 'No title'),
                    'url': f"https://www.youtube.com/watch?v={video_id}"
                })
        
        if not documents:
            return jsonify({
                'success': False,
                'error': 'No valid transcriptions found',
                'week_key': week_key,
                'video_count': 0
            }), 400
        
        # Perform analysis
        video_ids = [vm['video_id'] for vm in video_metadata]
        titles = [vm['title'] for vm in video_metadata]
        video_urls = [vm['url'] for vm in video_metadata]
        
        results = analyzer.analyze_topics(documents, video_ids=video_ids, titles=titles, urls=video_urls)
        
        if results.get('success'):
            return jsonify({
                'success': True,
                'week_key': week_key,
                'video_count': len(videos),
                'topics': results.get('topics', []),
                'message': 'Current week analysis complete (not cached)'
            })
        else:
            return jsonify({
                'success': False,
                'error': results.get('error', 'Analysis failed'),
                'week_key': week_key,
                'video_count': len(videos)
            }), 500
            
    except Exception as e:
        logging.error(f"Error in current week analysis: {str(e)}", exc_info=True)
        return jsonify({
            'success': False,
            'error': f'Current week analysis failed: {str(e)}'
        }), 500

@app.route('/api/analyze-week34-only', methods=['POST'])
def analyze_week34_only():
    """API endpoint to analyze Week 34 (2025) YouTube videos separately"""
    if not MODELS_AVAILABLE:
        return jsonify({'error': 'YouTube model not available'}), 500
        
    try:
        # Get parameters from request
        data = request.get_json()
        n_topics = data.get('n_topics', 20)
        max_features = data.get('max_features', 1000)
        
        # Validate parameters
        if not isinstance(n_topics, int) or n_topics < 1 or n_topics > 80:
            return jsonify({'error': 'Number of topics must be between 1 and 80'}), 400
        
        if not isinstance(max_features, int) or max_features < 10 or max_features > 50000:
            return jsonify({'error': 'Max features must be between 10 and 50000'}), 400
        
        # Get Week 34 videos specifically 
        weekly_videos = YOUTUBE_MODEL.get_videos_by_weeks(start_week=34, start_year=2025)
        
        if not weekly_videos or '2025-W34' not in weekly_videos:
            return jsonify({
                'success': False,
                'error': 'No Week 34 videos found in database'
            }), 404
        
        week34_videos = weekly_videos['2025-W34']
        
        if len(week34_videos) < 2:
            return jsonify({
                'success': False,
                'error': f'Not enough Week 34 videos ({len(week34_videos)}) for analysis'
            }), 400
        
        # Use Week 34 specific cache key
        week34_cache_key = f"week34_only_{n_topics}_{max_features}"
        cached_result = load_from_cache("youtube", week34_cache_key, n_topics, max_features)
        
        if cached_result is not None:
            logging.info("Loading cached Week 34 only results")
            return jsonify({
                'success': True,
                'week_result': cached_result,
                'cached': True
            })
        
        # Smart topic adjustment for Week 34's large dataset
        week_topics = min(n_topics, 50)  # Cap at 50 for large dataset
        week_topics = min(week_topics, len(week34_videos) // 2)  # Max half the videos
        week_topics = max(1, week_topics)  # At least 1 topic
        
        logging.info(f"Analyzing Week 34: {len(week34_videos)} videos with {week_topics} topics")
        
        # Initialize topic analyzer
        analyzer = TopicAnalyzer(
            n_topics=week_topics,
            max_features=min(max_features, 2000),
            max_df=0.95,
            min_df=max(2, len(week34_videos) // 1000)
        )
        
        # Prepare data for analysis with validation
        texts = []
        video_ids = []
        urls = []
        titles = []
        summaries = []
        
        for v in week34_videos:
            if hasattr(v, 'transcription') and v.transcription and isinstance(v.transcription, str):
                texts.append(v.transcription)
                video_ids.append(v.videoid if hasattr(v, 'videoid') else 'unknown')
                urls.append(v.url if hasattr(v, 'url') else '')
                titles.append(f"YouTube Video {v.videoid}" if hasattr(v, 'videoid') else "Unknown Video")
                
                # Safe summary creation
                transcription = v.transcription.strip()
                if len(transcription) > 100:
                    summaries.append(transcription[:100] + "...")
                else:
                    summaries.append(transcription)
        
        logging.info(f"Processing {len(texts)} valid Week 34 texts")
        
        # Perform topic modeling
        results = analyzer.analyze_topics(texts, video_ids, titles, urls, summaries)
        
        if results.get('success'):
            week_result = {
                'success': True,
                'video_count': len(week34_videos),
                'topics_analyzed': week_topics,
                'week_info': '2025-W34',
                'topics': results.get('topics', []),
                'document_assignments': results.get('document_assignments', []),
                'topic_statistics': results.get('topic_statistics', [])
            }
            
            # Save to cache
            save_to_cache("youtube", week34_cache_key, n_topics, max_features, week_result)
            
            return jsonify({
                'success': True,
                'week_result': week_result,
                'cached': False
            })
        else:
            return jsonify({
                'success': False,
                'error': results.get('error', 'Week 34 analysis failed')
            }), 500
            
    except MemoryError as mem_e:
        logging.error(f"Memory error in Week 34 analysis: {str(mem_e)}")
        return jsonify({
            'success': False,
            'error': 'Week 34 analysis failed due to insufficient memory. Try reducing topic count or max features.'
        }), 500
    except Exception as e:
        logging.error(f"Error in Week 34 analysis: {str(e)}", exc_info=True)
        return jsonify({
            'success': False,
            'error': f'Week 34 analysis failed: {str(e)[:300]}...' if len(str(e)) > 300 else str(e)
        }), 500

@app.route('/api/gemini-chat', methods=['POST'])
def gemini_chat():
    """Chat with Gemini using retrieved context"""
    try:
        import google.generativeai as genai
        
        # Get API key from environment
        api_key = os.environ.get('GEMINI_API_KEY')
        if not api_key:
            return jsonify({
                'success': False,
                'error': 'GEMINI_API_KEY not found in environment'
            }), 400
        
        # Configure Gemini
        genai.configure(api_key=api_key)
        
        # Get request data
        data = request.get_json()
        user_prompt = data.get('prompt', '')
        context = data.get('context', '')
        
        if not user_prompt:
            return jsonify({
                'success': False,
                'error': 'Prompt is required'
            }), 400
        
        if not context:
            return jsonify({
                'success': False,
                'error': 'Context is required'
            }), 400
        
        # Create the model with timeout configuration
        model = genai.GenerativeModel(
            'gemini-2.5-pro',
            generation_config=genai.types.GenerationConfig(
                temperature=0.7,
                max_output_tokens=8192,
            )
        )
        
        # Build the full prompt with context
        full_prompt = f"""Compose a news article on the specified topic, keeping the total length under 3000 characters (including title and description). Maintain an engaging and accessible tone suitable for a general audience. The piece must include a catchy, news-style title and a 10-word maximum topic description/subtitle Integrate authoritative references or citations (mentioning the source/author/institution) whenever factual claims are made. Ensure the body of the article maintains a clear, logical connection and flow to the main topic and subtitle.

CONTEXT (Use this information to compose the article):
{context}

TOPIC:
{user_prompt}

Please compose the news article based on the topic and context provided above.
"""
        
        # Generate response with timeout handling
        logging.info(f"Sending request to Gemini with context length: {len(context)} chars")
        response = model.generate_content(
            full_prompt,
            request_options={'timeout': 240}  # 4 minute timeout for API call
        )
        logging.info("Gemini response received successfully")
        
        return jsonify({
            'success': True,
            'response': response.text
        })
        
    except Exception as e:
        error_msg = str(e)
        logging.error(f"Error in Gemini chat: {error_msg}", exc_info=True)
        
        # Provide user-friendly error messages
        if 'timeout' in error_msg.lower():
            user_error = 'Request timeout - the context might be too large or Gemini is taking too long. Please try again.'
        elif '429' in error_msg or 'quota' in error_msg.lower():
            user_error = 'API quota exceeded. Please try again later.'
        elif '403' in error_msg or 'permission' in error_msg.lower():
            user_error = 'API key error. Please check your GEMINI_API_KEY.'
        else:
            user_error = f'Error generating article: {error_msg[:200]}'
        
        return jsonify({
            'success': False,
            'error': user_error
        }), 500

@app.route('/api/save-to-db', methods=['POST'])
def save_to_db():
    """Save generated news article to database"""
    try:
        from models import News
        
        data = request.get_json()
        
        # Extract data from request
        social_media_name = data.get('social_media_name', '')
        week_year = data.get('week_year', '')
        topic = data.get('topic', '')
        keywords = data.get('keywords', '')
        article = data.get('article', '')
        header = data.get('header', '')
        sourcelist = data.get('sourcelist', '')
        
        # Validate required fields
        if not article:
            return jsonify({
                'success': False,
                'error': 'Article content is required'
            }), 400
        
        # Create new news entry
        news_entry = News(
            social_media_name=social_media_name,
            week_year=week_year,
            topic=topic,
            keywords=keywords,
            article=article,
            header=header,
            sourcelist=sourcelist
        )
        
        db.session.add(news_entry)
        db.session.commit()
        
        logging.info(f"Successfully saved news article to database. ID: {news_entry.id}, Topic: {topic}, Week: {week_year}")
        
        return jsonify({
            'success': True,
            'message': 'Article saved successfully',
            'id': news_entry.id
        })
        
    except Exception as e:
        db.session.rollback()
        error_msg = str(e)
        logging.error(f"Error saving to database: {error_msg}", exc_info=True)
        
        return jsonify({
            'success': False,
            'error': f'Failed to save to database: {error_msg}'
        }), 500

@app.route('/api/save-content-ideas', methods=['POST'])
def save_content_ideas():
    """Save generated content ideas to database"""
    try:
        from models import ContentIdeas
        import re
        
        data = request.get_json()
        
        # Extract data from request
        ideas_text = data.get('ideas', '')
        topic = data.get('topic', '')
        week = data.get('week', '')
        
        # Validate required fields
        if not ideas_text:
            return jsonify({
                'success': False,
                'error': 'Ideas content is required'
            }), 400
        
        # Parse ideas from text
        # Expected format: "Idea Title: ...\nIdea Hook: ...\nIdea Description: ..."
        ideas = []
        
        # Split by double newlines to separate ideas
        idea_blocks = re.split(r'\n\s*\n', ideas_text.strip())
        
        for block in idea_blocks:
            if not block.strip():
                continue
                
            # Extract title, hook, and description using regex
            title_match = re.search(r'(?:Idea\s+)?Title:\s*(.+?)(?=\n|$)', block, re.IGNORECASE)
            hook_match = re.search(r'(?:Idea\s+)?Hook:\s*(.+?)(?=\n|$)', block, re.IGNORECASE)
            desc_match = re.search(r'(?:Idea\s+)?Description:\s*(.+?)(?=\n|$)', block, re.IGNORECASE | re.DOTALL)
            
            if title_match:
                title_text = title_match.group(1).strip()
                hook_text = hook_match.group(1).strip() if hook_match else ''
                desc_text = desc_match.group(1).strip() if desc_match else ''
                
                ideas.append({
                    'title': title_text,
                    'hook': hook_text,
                    'description': desc_text
                })
        
        if not ideas:
            return jsonify({
                'success': False,
                'error': 'No ideas could be parsed from the content'
            }), 400
        
        # Save each idea to database
        saved_count = 0
        for idea in ideas:
            content_idea = ContentIdeas(
                title=idea['title'],
                hook=idea['hook'],
                description=idea['description'],
                topic=topic,
                week=week
            )
            db.session.add(content_idea)
            saved_count += 1
        
        db.session.commit()
        
        logging.info(f"Successfully saved {saved_count} content ideas to database. Topic: {topic}, Week: {week}")
        
        return jsonify({
            'success': True,
            'message': f'{saved_count} ideas saved successfully',
            'count': saved_count
        })
        
    except Exception as e:
        db.session.rollback()
        error_msg = str(e)
        logging.error(f"Error saving content ideas to database: {error_msg}", exc_info=True)
        
        return jsonify({
            'success': False,
            'error': f'Failed to save ideas to database: {error_msg}'
        }), 500

@app.route('/api/sync-ideas-to-sheets', methods=['POST'])
def sync_ideas_to_sheets():
    """Sync content ideas to Google Sheets"""
    try:
        from google_sheets_service import GoogleSheetsService
        from models import ContentIdeas
        
        # Get all content ideas from database
        all_ideas = ContentIdeas.query.order_by(ContentIdeas.generateddate.desc()).all()
        
        if not all_ideas:
            return jsonify({
                'success': False,
                'error': 'No ideas found in database to sync'
            }), 400
        
        # Initialize Google Sheets service
        sheets_service = GoogleSheetsService()
        
        # Export ideas to Google Sheets
        result = sheets_service.export_content_ideas(all_ideas)
        
        if result['success']:
            return jsonify({
                'success': True,
                'message': result['message'],
                'exported': result['exported']
            })
        else:
            return jsonify({
                'success': False,
                'error': result['message']
            }), 500
        
    except Exception as e:
        error_msg = str(e)
        logging.error(f"Error syncing ideas to Google Sheets: {error_msg}", exc_info=True)
        
        return jsonify({
            'success': False,
            'error': f'Failed to sync to Google Sheets: {error_msg}'
        }), 500

@app.route('/api/export-to-google-docs', methods=['POST'])
def export_to_google_docs():
    """Export article content to Google Docs"""
    try:
        from googleapiclient.discovery import build
        from google.oauth2.credentials import Credentials
        from google_auth_oauthlib.flow import Flow
        import json
        import traceback
        
        logging.info("=== Starting Google Docs Export ===")
        
        # Get request data
        data = request.get_json()
        content = data.get('content', '')
        title = data.get('title', 'RAG Retriever - News Article')
        
        logging.info(f"Export request - Title: {title}, Content length: {len(content)}")
        
        if not content:
            logging.error("No content provided for export")
            return jsonify({
                'success': False,
                'error': 'Content is required'
            }), 400
        
        # Get Google credentials from environment
        credentials_json = os.environ.get('GOOGLE_DOCS_CREDENTIALS')
        
        if not credentials_json:
            logging.error("GOOGLE_DOCS_CREDENTIALS not found in environment")
            return jsonify({
                'success': False,
                'error': 'Google Docs credentials not configured. Please add GOOGLE_DOCS_CREDENTIALS to your secrets.'
            }), 400
        
        logging.info("Found GOOGLE_DOCS_CREDENTIALS in environment")
        
        # Parse credentials
        try:
            creds_info = json.loads(credentials_json)
            logging.info(f"Parsed credentials JSON. Project ID: {creds_info.get('project_id', 'N/A')}")
            logging.info(f"Service account email: {creds_info.get('client_email', 'N/A')}")
        except Exception as parse_error:
            logging.error(f"Failed to parse credentials JSON: {str(parse_error)}")
            return jsonify({
                'success': False,
                'error': f'Invalid credentials JSON: {str(parse_error)}'
            }), 400
        
        # Build the Docs API service
        from google.oauth2 import service_account
        
        try:
            logging.info("Creating service account credentials...")
            credentials = service_account.Credentials.from_service_account_info(
                creds_info,
                scopes=['https://www.googleapis.com/auth/documents', 'https://www.googleapis.com/auth/drive']
            )
            logging.info("Service account credentials created successfully")
        except Exception as cred_error:
            logging.error(f"Failed to create credentials: {str(cred_error)}")
            logging.error(traceback.format_exc())
            return jsonify({
                'success': False,
                'error': f'Credentials error: {str(cred_error)}'
            }), 400
        
        try:
            logging.info("Building Google Docs API service...")
            docs_service = build('docs', 'v1', credentials=credentials)
            logging.info("Building Google Drive API service...")
            drive_service = build('drive', 'v3', credentials=credentials)
            logging.info("API services built successfully")
        except Exception as build_error:
            logging.error(f"Failed to build API services: {str(build_error)}")
            logging.error(traceback.format_exc())
            return jsonify({
                'success': False,
                'error': f'API service build error: {str(build_error)}'
            }), 400
        
        # Get or create Google Doc
        doc_id = os.environ.get('GOOGLE_DOCS_ID')
        
        if doc_id:
            # Use existing document
            logging.info(f"Using existing Google Doc with ID: {doc_id}")
            
            # Get current document to find the end index
            try:
                doc = docs_service.documents().get(documentId=doc_id).execute()
                end_index = doc.get('body', {}).get('content', [{}])[-1].get('endIndex', 1)
                logging.info(f"Document accessed successfully. End index: {end_index}")
            except Exception as get_error:
                logging.error(f"Failed to access existing document: {str(get_error)}")
                return jsonify({
                    'success': False,
                    'error': f'Cannot access document {doc_id}. Make sure the service account ({creds_info.get("client_email")}) has edit permission.'
                }), 500
            
            # Append content to the document
            try:
                logging.info(f"Appending content to document {doc_id}...")
                
                # Add separator and new content
                separator = f"\n\n{'='*50}\n{title}\n{'='*50}\n\n"
                full_content = separator + content
                
                requests = [
                    {
                        'insertText': {
                            'location': {
                                'index': end_index - 1,
                            },
                            'text': full_content
                        }
                    }
                ]
                
                docs_service.documents().batchUpdate(
                    documentId=doc_id,
                    body={'requests': requests}
                ).execute()
                logging.info("Content appended successfully")
            except Exception as insert_error:
                logging.error(f"Failed to append content: {str(insert_error)}")
                logging.error(traceback.format_exc())
                return jsonify({
                    'success': False,
                    'error': f'Content insertion failed: {str(insert_error)}'
                }), 500
        else:
            # Create a new Google Doc
            try:
                logging.info("No GOOGLE_DOCS_ID found. Creating new Google Doc...")
                doc = docs_service.documents().create(body={'title': title}).execute()
                doc_id = doc.get('documentId')
                logging.info(f"Successfully created Google Doc with ID: {doc_id}")
            except Exception as create_error:
                logging.error(f"Failed to create Google Doc: {str(create_error)}")
                logging.error(traceback.format_exc())
                return jsonify({
                    'success': False,
                    'error': f'Document creation failed: {str(create_error)}'
                }), 500
            
            # Insert content into the new document
            try:
                logging.info(f"Inserting content into document {doc_id}...")
                requests = [
                    {
                        'insertText': {
                            'location': {
                                'index': 1,
                            },
                            'text': content
                        }
                    }
                ]
                
                docs_service.documents().batchUpdate(
                    documentId=doc_id,
                    body={'requests': requests}
                ).execute()
                logging.info("Content inserted successfully")
            except Exception as insert_error:
                logging.error(f"Failed to insert content: {str(insert_error)}")
                logging.error(traceback.format_exc())
                return jsonify({
                    'success': False,
                    'error': f'Content insertion failed: {str(insert_error)}'
                }), 500
            
            # Make the new document publicly accessible (optional)
            try:
                logging.info("Setting document permissions...")
                permission = {
                    'type': 'anyone',
                    'role': 'reader'
                }
                drive_service.permissions().create(
                    fileId=doc_id,
                    body=permission
                ).execute()
                logging.info("Permissions set successfully")
            except Exception as perm_error:
                logging.warning(f"Could not set permissions (non-critical): {str(perm_error)}")
        
        doc_url = f"https://docs.google.com/document/d/{doc_id}/edit"
        
        logging.info(f"=== Export completed successfully. URL: {doc_url} ===")
        
        return jsonify({
            'success': True,
            'doc_url': doc_url,
            'doc_id': doc_id
        })
        
    except Exception as e:
        error_msg = str(e)
        logging.error(f"=== UNEXPECTED ERROR in Google Docs export ===")
        logging.error(f"Error type: {type(e).__name__}")
        logging.error(f"Error message: {error_msg}")
        logging.error(f"Full traceback:\n{traceback.format_exc()}")
        
        # Provide user-friendly error messages
        if 'credentials' in error_msg.lower():
            user_error = 'Invalid Google Docs credentials. Please check your GOOGLE_DOCS_CREDENTIALS secret.'
        elif 'quota' in error_msg.lower():
            user_error = 'Google Docs API quota exceeded. Please try again later.'
        elif '403' in error_msg or 'permission' in error_msg.lower():
            user_error = 'Permission denied. Please ensure: 1) Google Docs API and Google Drive API are enabled in Google Cloud Console, 2) Your service account has the required permissions/roles in the project.'
        else:
            user_error = f'Error creating Google Doc: {error_msg[:200]}'
        
        return jsonify({
            'success': False,
            'error': user_error,
            'debug_error': error_msg  # Include full error for debugging
        }), 500

@app.route('/api/test')
def test_api():
    """Simple test endpoint to verify API access"""
    endpoints = [
        'GET /api/health - Check system health',
        'POST /api/analyze - Run YouTube topic analysis',
        'POST /api/analyze-youtube-weekly - Run weekly YouTube analysis',
        'POST /api/analyze-current-week - Analyze current week (not cached)',
        'POST /api/clear-cache - Clear analysis cache',
        'GET /api/database-records - Get cached weekly records',
        'POST /api/gemini-chat - Chat with Gemini using context',
        'POST /api/export-to-google-docs - Export article to Google Docs',
        'POST /api/save-to-db - Save news article to database'
    ]
    
    return jsonify({
        'status': 'success',
        'message': 'API is accessible',
        'models_available': MODELS_AVAILABLE,
        'youtube_model_available': YOUTUBE_MODEL is not None,
        'endpoints': endpoints
    })

@app.route('/api/test-google-credentials', methods=['GET'])
def test_google_credentials():
    """Test Google service account credentials and permissions"""
    import json
    from google.oauth2 import service_account
    from googleapiclient.discovery import build
    
    result = {
        'credentials_found': False,
        'credentials_valid': False,
        'service_account_email': None,
        'project_id': None,
        'scopes_requested': [],
        'apis_tested': {},
        'errors': []
    }
    
    try:
        # Check if credentials exist
        credentials_json = os.environ.get('GOOGLE_DOCS_CREDENTIALS')
        if not credentials_json:
            result['errors'].append('GOOGLE_DOCS_CREDENTIALS not found in environment')
            return jsonify(result), 400
        
        result['credentials_found'] = True
        
        # Parse credentials
        try:
            creds_info = json.loads(credentials_json)
            result['service_account_email'] = creds_info.get('client_email')
            result['project_id'] = creds_info.get('project_id')
        except Exception as e:
            result['errors'].append(f'Failed to parse credentials: {str(e)}')
            return jsonify(result), 400
        
        # Test with different scopes
        scopes = [
            'https://www.googleapis.com/auth/documents',
            'https://www.googleapis.com/auth/drive',
            'https://www.googleapis.com/auth/spreadsheets'
        ]
        result['scopes_requested'] = scopes
        
        # Create credentials
        try:
            credentials = service_account.Credentials.from_service_account_info(
                creds_info,
                scopes=scopes
            )
            result['credentials_valid'] = True
        except Exception as e:
            result['errors'].append(f'Failed to create credentials: {str(e)}')
            return jsonify(result), 400
        
        # Test Google Docs API
        try:
            docs_service = build('docs', 'v1', credentials=credentials)
            # Try to create a test document
            test_doc = docs_service.documents().create(body={'title': 'Test Document - Permission Check'}).execute()
            doc_id = test_doc.get('documentId')
            result['apis_tested']['docs'] = {
                'status': 'success',
                'message': f'Created test document: {doc_id}',
                'doc_url': f'https://docs.google.com/document/d/{doc_id}/edit'
            }
            
            # Delete the test document
            try:
                drive_service = build('drive', 'v3', credentials=credentials)
                drive_service.files().delete(fileId=doc_id).execute()
                result['apis_tested']['docs']['cleanup'] = 'Test document deleted'
            except:
                result['apis_tested']['docs']['cleanup'] = 'Could not delete test document'
                
        except Exception as e:
            result['apis_tested']['docs'] = {
                'status': 'failed',
                'error': str(e)
            }
            result['errors'].append(f'Google Docs API test failed: {str(e)}')
        
        # Test Google Sheets API
        try:
            sheets_service = build('sheets', 'v4', credentials=credentials)
            spreadsheet_id = os.environ.get('GOOGLE_SHEETS_SPREADSHEET_ID')
            if spreadsheet_id:
                spreadsheet = sheets_service.spreadsheets().get(spreadsheetId=spreadsheet_id).execute()
                result['apis_tested']['sheets'] = {
                    'status': 'success',
                    'message': f'Can access spreadsheet: {spreadsheet.get("properties", {}).get("title")}',
                    'spreadsheet_id': spreadsheet_id
                }
            else:
                result['apis_tested']['sheets'] = {
                    'status': 'skipped',
                    'message': 'GOOGLE_SHEETS_SPREADSHEET_ID not configured'
                }
        except Exception as e:
            result['apis_tested']['sheets'] = {
                'status': 'failed',
                'error': str(e)
            }
        
        # Test Google Drive API
        try:
            drive_service = build('drive', 'v3', credentials=credentials)
            # Just test listing files (doesn't create anything)
            files_result = drive_service.files().list(pageSize=1).execute()
            result['apis_tested']['drive'] = {
                'status': 'success',
                'message': 'Drive API accessible'
            }
        except Exception as e:
            result['apis_tested']['drive'] = {
                'status': 'failed',
                'error': str(e)
            }
        
        return jsonify(result)
        
    except Exception as e:
        result['errors'].append(f'Unexpected error: {str(e)}')
        return jsonify(result), 500

