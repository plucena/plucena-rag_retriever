from app import db
from sqlalchemy import text, func
from datetime import datetime, timedelta
import logging
import calendar

class News(db.Model):
    """Database model for storing generated news articles"""
    __tablename__ = 'news'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    social_media_name = db.Column(db.Text)  # Referenced authors
    week_year = db.Column(db.String(20))  # e.g., "2025-W40"
    topic = db.Column(db.String(100))  # e.g., "Topic 1 2025-W40"
    keywords = db.Column(db.Text)  # Topic keywords list (comma-separated or JSON)
    article = db.Column(db.Text)  # Article content
    header = db.Column(db.String(512))  # Key theme (limited to 512 characters)
    sourcelist = db.Column(db.Text)  # Retrieved context
    created_at = db.Column(db.DateTime, server_default=db.func.current_timestamp())
    
    __table_args__ = (
        db.Index('idx_news_lookup', 'week_year', 'topic'),
    )

class ContentIdeas(db.Model):
    """Database model for storing content ideas"""
    __tablename__ = 'content_ideas'
    
    ideaid = db.Column(db.Integer, primary_key=True, autoincrement=True)
    title = db.Column(db.Text, nullable=False)
    hook = db.Column(db.Text)
    description = db.Column(db.Text)
    shortformvideoideas = db.Column(db.Text)
    generateideaintolongform = db.Column(db.Boolean, default=False)
    generateddate = db.Column(db.DateTime(timezone=True), server_default=db.func.current_timestamp())
    topic = db.Column(db.Text)
    week = db.Column(db.Text)
    googledocs = db.Column(db.Text)

class TrendsCache(db.Model):
    """Database model for storing trends cache data"""
    __tablename__ = 'trends'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    cache_type = db.Column(db.String(50), nullable=False, index=True)  # youtube, tweets, podcasts, tiktok
    week_key = db.Column(db.String(20), nullable=False, index=True)  # e.g., "2025-W34"
    cache_key = db.Column(db.String(100), nullable=False, index=True)  # hash of week+topics+features
    n_topics = db.Column(db.Integer, nullable=False)
    max_features = db.Column(db.Integer, nullable=False)
    results = db.Column(db.Text, nullable=False)  # JSON string of analysis results
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    
    # Create composite index for fast lookups
    __table_args__ = (
        db.Index('idx_cache_lookup', 'cache_type', 'week_key', 'cache_key'),
    )

class YouTubeTranscription(db.Model):
    __tablename__ = 'youtube_transcriptions_alt'
    
    id = db.Column(db.Integer, primary_key=True)
    video_id = db.Column(db.String(255))
    title = db.Column(db.String(500))
    transcript = db.Column(db.Text)
    channel_name = db.Column(db.String(255))
    upload_date = db.Column(db.DateTime)
    duration = db.Column(db.Integer)
    view_count = db.Column(db.BigInteger)
    like_count = db.Column(db.Integer)
    comment_count = db.Column(db.Integer)
    
    @staticmethod
    def get_transcriptions(limit=None):
        """Fetch transcriptions from the database"""
        try:
            sql = text("""
                SELECT videoid, title, transcription, created_time, summary
                FROM youtube_transcriptions_alt 
                WHERE transcription IS NOT NULL 
                AND LENGTH(transcription) > 10
                ORDER BY created_time DESC
                {limit_clause}
            """.format(limit_clause=f"LIMIT {limit}" if limit else ""))
            
            result = db.session.execute(sql)
            
            # Convert to objects 
            videos = []
            for row in result:
                videoid = row[0]
                title = row[1]
                transcription = row[2]
                created_time = row[3]
                summary = row[4] if len(row) > 4 else title
                
                video = type('Video', (), {
                    'videoid': videoid,
                    'url': f'https://youtube.com/watch?v={videoid}',
                    'transcription': transcription,
                    'created_time': created_time,
                    'summary': summary,
                    'title': title
                })()
                videos.append(video)
                
            return videos
        except Exception as e:
            db.session.rollback()
            logging.error(f"Error in get_transcriptions: {str(e)}")
            return []
    
    @staticmethod
    def get_transcription_count():
        """Get the total count of non-empty transcriptions"""
        try:
            sql = text("""
                SELECT COUNT(*) 
                FROM youtube_transcriptions_alt 
                WHERE transcription IS NOT NULL 
                AND LENGTH(transcription) > 10
            """)
            result = db.session.execute(sql)
            return result.scalar()
        except Exception as e:
            db.session.rollback()
            return 0
    
    @staticmethod
    def get_videos_by_weeks(start_week=34, start_year=2025):
        """Fetch YouTube videos grouped by weeks starting from specified week"""
        try:
            # Get videos with dates from the specified week onwards using SQL week filtering
            sql = text("""
                SELECT video_id, title, transcript, upload_date
                FROM youtube_transcriptions_alt 
                WHERE transcript IS NOT NULL 
                AND LENGTH(transcript) > 10
                AND upload_date IS NOT NULL
                AND (
                    (EXTRACT(YEAR FROM upload_date) = :start_year AND EXTRACT(WEEK FROM upload_date) >= :start_week)
                    OR (EXTRACT(YEAR FROM upload_date) > :start_year)
                )
                ORDER BY upload_date DESC
            """)
            result = db.session.execute(sql, {"start_year": start_year, "start_week": start_week})
            
            # Group videos by weeks
            weekly_videos = {}
            if result:
                for row in result:
                    video_id = row[0]
                    title = row[1] 
                    transcript = row[2]
                    upload_date = row[3]
                    
                    if upload_date:
                        # Get ISO week information
                        year, week, _ = upload_date.isocalendar()
                        week_key = f"{year}-W{week:02d}"
                        
                        # Create video object
                        video = type('Video', (), {
                            'videoid': video_id,
                            'video_id': video_id,
                            'url': f'https://youtube.com/watch?v={video_id}',
                            'transcription': transcript,
                            'transcript': transcript,
                            'created_time': upload_date,
                            'upload_date': upload_date,
                            'summary': title[:100] + "..." if title and len(title) > 100 else (title or ""),
                            'title': title
                        })()
                        
                        if week_key not in weekly_videos:
                            weekly_videos[week_key] = []
                        weekly_videos[week_key].append(video)
            
            return weekly_videos
            
        except Exception as e:
            db.session.rollback()
            logging.error(f"Error in get_videos_by_weeks: {str(e)}")
            return {}
