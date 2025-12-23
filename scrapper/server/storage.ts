import {
  linkedinConfig, tweetsConfig, tiktokVideos, tiktokConfig,
  tiktokTranscriptions, youtubeVideos, youtubeConfig, youtubeTranscriptionsAlt,
  podcastData, podcastsConfig, scheduleConfig, importFlows,
  type LinkedInConfig, type InsertLinkedInConfig,
  type TweetsConfig, type InsertTweetsConfig, type TikTokVideo, type InsertTikTokVideo,
  type TikTokConfig, type InsertTikTokConfig, type TiktokTranscription, type InsertTiktokTranscription,
  type YouTubeVideo, type InsertYouTubeVideo, type YouTubeConfig, type InsertYouTubeConfig,
  type YouTubeTranscription, type InsertYouTubeTranscription, type PodcastData, type InsertPodcastData,
  type PodcastsConfig, type InsertPodcastsConfig, type ScheduleConfig, type InsertScheduleConfig,
  type ImportFlow, type InsertImportFlow
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, count, like, and, gte, lte, or, isNull, sql } from "drizzle-orm";

export interface IStorage {
  // LinkedIn config operations (keep config for Trusted Sources)
  getLinkedInConfig(): Promise<LinkedInConfig[]>;
  createLinkedInConfig(config: InsertLinkedInConfig): Promise<LinkedInConfig>;
  updateLinkedInConfig(name: string, config: Partial<InsertLinkedInConfig>): Promise<LinkedInConfig>;
  deleteLinkedInConfig(name: string): Promise<void>;

  // Tweets config operations (keep config for Trusted Sources)
  getTweetsConfig(): Promise<TweetsConfig[]>;
  createTweetsConfig(config: InsertTweetsConfig): Promise<TweetsConfig>;
  updateTweetsConfig(tweeterUrl: string, config: Partial<InsertTweetsConfig>): Promise<TweetsConfig>;
  deleteTweetsConfig(tweeterUrl: string): Promise<void>;

  // TikTok operations
  getTikTokVideos(limit?: number, offset?: number, search?: string, parsed?: string): Promise<{ videos: TikTokVideo[], total: number }>;
  getTikTokVideo(videoId: string): Promise<TikTokVideo | undefined>;
  createTikTokVideo(video: InsertTikTokVideo): Promise<TikTokVideo>;
  updateTikTokVideo(videoId: string, video: Partial<InsertTikTokVideo>): Promise<TikTokVideo>;
  deleteTikTokVideo(videoId: string): Promise<void>;
  getTikTokConfig(): Promise<TikTokConfig[]>;
  createTikTokConfig(config: InsertTikTokConfig): Promise<TikTokConfig>;
  updateTikTokConfig(searchTerms: string, config: Partial<InsertTikTokConfig>): Promise<TikTokConfig>;
  deleteTikTokConfig(searchTerms: string): Promise<void>;
  getTikTokTranscriptions(limit?: number, offset?: number, search?: string): Promise<{ transcriptions: TiktokTranscription[], total: number }>;
  getTikTokTranscription(videoUrl: string): Promise<TiktokTranscription | undefined>;
  createTikTokTranscription(transcription: InsertTiktokTranscription): Promise<TiktokTranscription>;
  upsertTikTokTranscription(transcription: InsertTiktokTranscription): Promise<TiktokTranscription>;
  updateTikTokTranscription(videoUrl: string, transcription: Partial<InsertTiktokTranscription>): Promise<TiktokTranscription>;
  deleteTikTokTranscription(videoUrl: string): Promise<void>;
  getUnparsedTikTokVideos(): Promise<TikTokVideo[]>;

  // YouTube operations
  getYouTubeVideos(limit?: number, offset?: number, search?: string, parsed?: string): Promise<{ videos: YouTubeVideo[], total: number }>;
  getYouTubeVideo(videoId: string): Promise<YouTubeVideo | undefined>;
  createYouTubeVideo(video: InsertYouTubeVideo): Promise<YouTubeVideo>;
  updateYouTubeVideo(videoId: string, video: Partial<InsertYouTubeVideo>): Promise<YouTubeVideo>;
  deleteYouTubeVideo(videoId: string): Promise<void>;
  getYouTubeConfig(): Promise<YouTubeConfig[]>;
  createYouTubeConfig(config: InsertYouTubeConfig): Promise<YouTubeConfig>;
  updateYouTubeConfig(searchTerms: string, config: Partial<InsertYouTubeConfig>): Promise<YouTubeConfig>;
  deleteYouTubeConfig(id: number): Promise<void>;
  getYouTubeTranscriptions(limit?: number, offset?: number, search?: string, mediaType?: string): Promise<{ transcriptions: YouTubeTranscription[], total: number }>;
  updateYouTubeTranscription(videoId: string, transcription: Partial<InsertYouTubeTranscription>): Promise<YouTubeTranscription>;

  // Podcast operations
  getPodcasts(limit?: number, offset?: number, search?: string): Promise<{ podcasts: YouTubeTranscription[], total: number }>;
  getPodcast(videoid: string): Promise<YouTubeTranscription | undefined>;
  createPodcast(podcast: InsertYouTubeTranscription): Promise<YouTubeTranscription>;
  updatePodcast(videoid: string, podcast: Partial<InsertYouTubeTranscription>): Promise<YouTubeTranscription>;
  deletePodcast(videoid: string): Promise<void>;
  getPodcastsConfig(): Promise<PodcastsConfig[]>;
  createPodcastsConfig(config: InsertPodcastsConfig): Promise<PodcastsConfig>;
  updatePodcastsConfig(name: string, config: Partial<InsertPodcastsConfig>): Promise<PodcastsConfig>;
  deletePodcastsConfig(name: string): Promise<void>;

  // Schedule config operations
  getScheduleConfigs(jobType?: string): Promise<ScheduleConfig[]>;
  createScheduleConfig(config: InsertScheduleConfig): Promise<ScheduleConfig>;
  updateScheduleConfig(id: number, config: Partial<InsertScheduleConfig>): Promise<ScheduleConfig>;
  deleteScheduleConfig(id: number): Promise<void>;
  updateScheduleLastRun(id: number): Promise<void>;

  // Import flow operations
  getImportFlows(limit?: number): Promise<ImportFlow[]>;
  getImportFlow(id: string): Promise<ImportFlow | undefined>;
  createImportFlow(flow: InsertImportFlow): Promise<ImportFlow>;
  updateImportFlow(id: string, flow: Partial<InsertImportFlow>): Promise<ImportFlow>;
  deleteImportFlow(id: string): Promise<void>;
  cleanupStuckImportFlows(): Promise<void>;

  // Analytics
  getDashboardStats(): Promise<{
    tweetsTotal: number;
    youtubeTotal: number;
    youtubeTranscriptionsTotal: number;
    tiktokTotal: number;
    tiktokTranscriptionsTotal: number;
    podcastsTotal: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  // Expose db for direct queries in database browser
  public db = db;
  
  // LinkedIn config operations (keep config for Trusted Sources)
  async getLinkedInConfig(): Promise<LinkedInConfig[]> {
    return await db.select().from(linkedinConfig).orderBy(desc(linkedinConfig.createdAt));
  }

  async createLinkedInConfig(config: InsertLinkedInConfig): Promise<LinkedInConfig> {
    const [newConfig] = await db.insert(linkedinConfig).values(config).returning();
    return newConfig;
  }

  async updateLinkedInConfig(name: string, config: Partial<InsertLinkedInConfig>): Promise<LinkedInConfig> {
    const [updatedConfig] = await db
      .update(linkedinConfig)
      .set(config)
      .where(eq(linkedinConfig.name, name))
      .returning();
    return updatedConfig;
  }

  async deleteLinkedInConfig(name: string): Promise<void> {
    await db.delete(linkedinConfig).where(eq(linkedinConfig.name, name));
  }

  // Tweets config operations (keep config for Trusted Sources)
  async getTweetsConfig(): Promise<TweetsConfig[]> {
    return await db.select().from(tweetsConfig).orderBy(desc(tweetsConfig.createdAt));
  }

  async createTweetsConfig(config: InsertTweetsConfig): Promise<TweetsConfig> {
    const [newConfig] = await db.insert(tweetsConfig).values(config).returning();
    return newConfig;
  }

  async updateTweetsConfig(tweeterUrl: string, config: Partial<InsertTweetsConfig>): Promise<TweetsConfig> {
    const [updatedConfig] = await db
      .update(tweetsConfig)
      .set(config)
      .where(eq(tweetsConfig.tweeterUrl, tweeterUrl))
      .returning();
    return updatedConfig;
  }

  async deleteTweetsConfig(tweeterUrl: string): Promise<void> {
    await db.delete(tweetsConfig).where(eq(tweetsConfig.tweeterUrl, tweeterUrl));
  }

  // TikTok operations
  async getTikTokVideos(limit = 50, offset = 0, search?: string, parsed?: string): Promise<{ videos: TikTokVideo[], total: number }> {
    const conditions = [];
    
    if (search) {
      conditions.push(like(tiktokVideos.videoId, `%${search}%`));
    }
    
    if (parsed === "false") {
      conditions.push(eq(tiktokVideos.parsed, false));
    } else if (parsed === "true") {
      conditions.push(eq(tiktokVideos.parsed, true));
    }
    
    const whereCondition = conditions.length > 0 ? and(...conditions) : undefined;

    const [videos, totalResult] = await Promise.all([
      db.select().from(tiktokVideos)
        .where(whereCondition)
        .orderBy(desc(tiktokVideos.uploadDate))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(tiktokVideos).where(whereCondition)
    ]);

    return { videos, total: totalResult[0].count };
  }

  async getTikTokVideo(videoId: string): Promise<TikTokVideo | undefined> {
    const [video] = await db.select().from(tiktokVideos).where(eq(tiktokVideos.videoId, videoId));
    return video || undefined;
  }

  async createTikTokVideo(video: InsertTikTokVideo): Promise<TikTokVideo> {
    const [newVideo] = await db.insert(tiktokVideos).values(video).returning();
    return newVideo;
  }

  async updateTikTokVideo(videoId: string, video: Partial<InsertTikTokVideo>): Promise<TikTokVideo> {
    const [updatedVideo] = await db
      .update(tiktokVideos)
      .set(video)
      .where(eq(tiktokVideos.videoId, videoId))
      .returning();
    return updatedVideo;
  }

  async deleteTikTokVideo(videoId: string): Promise<void> {
    await db.delete(tiktokVideos).where(eq(tiktokVideos.videoId, videoId));
  }

  async getTikTokConfig(): Promise<TikTokConfig[]> {
    return await db.select().from(tiktokConfig).orderBy(desc(tiktokConfig.createdAt));
  }

  async getTikTokConfigs(): Promise<TikTokConfig[]> {
    return await db.select().from(tiktokConfig).orderBy(desc(tiktokConfig.createdAt));
  }

  async getTikTokVideosByProfile(searchTerms: string): Promise<TikTokVideo[]> {
    // Now filter by channel name using the new column
    return await db.select().from(tiktokVideos)
      .where(eq(tiktokVideos.channelName, searchTerms))
      .orderBy(desc(tiktokVideos.uploadDate));
  }

  async getUnparsedTikTokVideos(): Promise<TikTokVideo[]> {
    return await db.select().from(tiktokVideos)
      .where(eq(tiktokVideos.parsed, false))
      .orderBy(desc(tiktokVideos.uploadDate));
  }

  async getUnparsedTikTokVideosCount(): Promise<number> {
    const result = await db.select({ count: count() })
      .from(tiktokVideos)
      .where(eq(tiktokVideos.parsed, false));
    return result[0].count;
  }

  async getUnparsedTikTokVideosCountByProfile(searchTerms: string): Promise<number> {
    // Now get actual count per profile using channel_name column
    const result = await db.select({ count: count() })
      .from(tiktokVideos)
      .where(and(
        eq(tiktokVideos.channelName, searchTerms),
        eq(tiktokVideos.parsed, false)
      ));
    
    const unparsedCount = result[0].count;
    console.log(`Profile ${searchTerms}: ${unparsedCount} actual unparsed videos`);
    return unparsedCount;
  }

  async createTikTokConfig(config: InsertTikTokConfig): Promise<TikTokConfig> {
    const [newConfig] = await db.insert(tiktokConfig).values(config).returning();
    return newConfig;
  }

  async updateTikTokConfig(searchTerms: string, config: Partial<InsertTikTokConfig>): Promise<TikTokConfig> {
    const [updatedConfig] = await db
      .update(tiktokConfig)
      .set(config)
      .where(eq(tiktokConfig.searchTerms, searchTerms))
      .returning();
    return updatedConfig;
  }

  async deleteTikTokConfig(searchTerms: string): Promise<void> {
    await db.delete(tiktokConfig).where(eq(tiktokConfig.searchTerms, searchTerms));
  }

  async getTikTokTranscriptions(limit = 50, offset = 0, search?: string): Promise<{ transcriptions: TiktokTranscription[], total: number }> {
    // Get TikTok transcriptions from youtube_transcriptions_alt table where media_type = 'TikTok'
    const conditions = search 
      ? and(
          like(youtubeTranscriptionsAlt.title, `%${search}%`),
          eq(youtubeTranscriptionsAlt.mediaType, 'TikTok')
        )
      : eq(youtubeTranscriptionsAlt.mediaType, 'TikTok');

    const [rawTranscriptions, totalResult] = await Promise.all([
      db.select({
        videoId: youtubeTranscriptionsAlt.videoId,
        title: youtubeTranscriptionsAlt.title,
        summary: youtubeTranscriptionsAlt.summary,
        transcript: youtubeTranscriptionsAlt.transcript,
        mediaType: youtubeTranscriptionsAlt.mediaType,
        channelName: youtubeTranscriptionsAlt.channelName,
        uploadDate: youtubeTranscriptionsAlt.uploadDate,
      }).from(youtubeTranscriptionsAlt)
        .where(conditions)
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(youtubeTranscriptionsAlt).where(conditions)
    ]);

    // Map to TiktokTranscription format with proper type casting
    const transcriptions = rawTranscriptions.map(raw => ({
      videoId: raw.videoId || '',
      title: raw.title,
      summary: raw.summary,
      transcript: raw.transcript,
      mediaType: raw.mediaType,
      channelName: raw.channelName,
      uploadDate: raw.uploadDate,
    })) as TiktokTranscription[];

    return { transcriptions, total: totalResult[0].count };
  }

  async getTikTokTranscription(videoId: string): Promise<TiktokTranscription | undefined> {
    const [raw] = await db.select({
      videoId: youtubeTranscriptionsAlt.videoId,
      title: youtubeTranscriptionsAlt.title,
      summary: youtubeTranscriptionsAlt.summary,
      transcript: youtubeTranscriptionsAlt.transcript,
      mediaType: youtubeTranscriptionsAlt.mediaType,
      channelName: youtubeTranscriptionsAlt.channelName,
      uploadDate: youtubeTranscriptionsAlt.uploadDate,
    }).from(youtubeTranscriptionsAlt)
      .where(and(
        eq(youtubeTranscriptionsAlt.videoId, videoId),
        eq(youtubeTranscriptionsAlt.mediaType, 'TikTok')
      ));
    
    if (!raw) return undefined;
    
    // Map to TiktokTranscription format with proper type casting
    return {
      videoId: raw.videoId || '',
      title: raw.title,
      summary: raw.summary,
      transcript: raw.transcript,
      mediaType: raw.mediaType,
      channelName: raw.channelName,
      uploadDate: raw.uploadDate,
    } as TiktokTranscription;
  }

  async createTikTokTranscription(transcription: InsertTiktokTranscription): Promise<TiktokTranscription> {
    const [newTranscription] = await db.insert(tiktokTranscriptions).values(transcription).returning();
    return newTranscription;
  }

  async upsertTikTokTranscription(transcription: InsertTiktokTranscription): Promise<TiktokTranscription> {
    console.log(`[STORAGE] upsertTikTokTranscription called with:`, JSON.stringify(transcription, null, 2));
    
    // Save TikTok transcriptions to youtube_transcriptions_alt table
    console.log(`[STORAGE] About to insert into youtube_transcriptions_alt table`);
    const [upsertedTranscription] = await db
      .insert(youtubeTranscriptionsAlt)
      .values({
        videoId: transcription.videoId,
        title: transcription.title,
        summary: transcription.summary,
        transcript: transcription.transcript,
        mediaType: transcription.mediaType,
        channelName: transcription.channelName,
        uploadDate: transcription.uploadDate,
        // Set YouTube-specific fields to null for TikTok content
        duration: null,
        viewCount: null,
        likeCount: null,
        commentCount: null,
      })
      .onConflictDoUpdate({
        target: youtubeTranscriptionsAlt.videoId,
        set: {
          title: transcription.title,
          summary: transcription.summary,
          transcript: transcription.transcript,
          mediaType: transcription.mediaType,
          channelName: transcription.channelName,
          uploadDate: transcription.uploadDate,
        },
      })
      .returning();
    
    console.log(`[STORAGE] Successfully inserted/updated in youtube_transcriptions_alt:`, JSON.stringify(upsertedTranscription, null, 2));
    
    // Return in the expected TiktokTranscription format
    return {
      videoId: upsertedTranscription.videoId,
      title: upsertedTranscription.title,
      summary: upsertedTranscription.summary,
      transcript: upsertedTranscription.transcript,
      mediaType: upsertedTranscription.mediaType,
      channelName: upsertedTranscription.channelName,
      uploadDate: upsertedTranscription.uploadDate,
    } as TiktokTranscription;
  }

  async updateTikTokTranscription(videoId: string, transcription: Partial<InsertTiktokTranscription>): Promise<TiktokTranscription> {
    const [updatedTranscription] = await db
      .update(tiktokTranscriptions)
      .set(transcription)
      .where(eq(tiktokTranscriptions.videoId, videoId))
      .returning();
    return updatedTranscription;
  }

  async deleteTikTokTranscription(videoId: string): Promise<void> {
    await db.delete(tiktokTranscriptions).where(eq(tiktokTranscriptions.videoId, videoId));
  }

  // YouTube operations
  async getUnparsedYouTubeVideos(limit?: number): Promise<YouTubeVideo[]> {
    const query = db.select().from(youtubeVideos)
      .where(eq(youtubeVideos.parsed, false));
    
    // Only apply limit if specified
    if (limit) {
      query.limit(limit);
    }
    
    return await query;
  }

  async getYouTubeVideos(limit = 50, offset = 0, search?: string, parsed?: string): Promise<{ videos: YouTubeVideo[], total: number }> {
    const conditions = [];
    
    if (search) {
      conditions.push(like(youtubeVideos.videoId, `%${search}%`));
    }
    
    if (parsed === "false") {
      conditions.push(eq(youtubeVideos.parsed, false));
    } else if (parsed === "true") {
      conditions.push(eq(youtubeVideos.parsed, true));
    }
    
    const whereCondition = conditions.length > 0 ? and(...conditions) : undefined;

    const [videos, totalResult] = await Promise.all([
      db.select().from(youtubeVideos)
        .where(whereCondition)
        .orderBy(desc(youtubeVideos.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(youtubeVideos).where(whereCondition)
    ]);

    return { videos, total: totalResult[0].count };
  }

  async getYouTubeVideo(videoId: string): Promise<YouTubeVideo | undefined> {
    try {
      const [video] = await db.select().from(youtubeVideos).where(eq(youtubeVideos.videoId, videoId));
      return video || undefined;
    } catch (error) {
      console.error(`Error fetching YouTube video ${videoId}:`, error);
      return undefined;
    }
  }

  async createYouTubeVideo(video: InsertYouTubeVideo): Promise<YouTubeVideo> {
    const [newVideo] = await db.insert(youtubeVideos).values(video).returning();
    return newVideo;
  }

  async updateYouTubeVideo(videoId: string, video: Partial<InsertYouTubeVideo>): Promise<YouTubeVideo> {
    const [updatedVideo] = await db
      .update(youtubeVideos)
      .set(video)
      .where(eq(youtubeVideos.videoId, videoId))
      .returning();
    return updatedVideo;
  }

  async deleteYouTubeVideo(videoId: string): Promise<void> {
    await db.delete(youtubeVideos).where(eq(youtubeVideos.videoId, videoId));
  }

  async getYouTubeConfig(): Promise<YouTubeConfig[]> {
    return await db.select().from(youtubeConfig).orderBy(desc(youtubeConfig.createdAt));
  }

  async getYouTubeConfigs(): Promise<YouTubeConfig[]> {
    return this.getYouTubeConfig();
  }

  async getYouTubeVideosByChannel(channelUrl: string): Promise<YouTubeVideo[]> {
    // For now, return all videos since we don't have channel mapping in the current schema
    // In a real implementation, you'd track which channel each video came from
    return await db.select().from(youtubeVideos);
  }

  async createYouTubeConfig(config: InsertYouTubeConfig): Promise<YouTubeConfig> {
    const [newConfig] = await db.insert(youtubeConfig).values(config).returning();
    return newConfig;
  }

  async updateYouTubeConfig(searchTerms: string, config: Partial<InsertYouTubeConfig>): Promise<YouTubeConfig> {
    const [updatedConfig] = await db
      .update(youtubeConfig)
      .set(config)
      .where(eq(youtubeConfig.searchTerms, searchTerms))
      .returning();
    return updatedConfig;
  }

  async deleteYouTubeConfig(id: number): Promise<void> {
    await db.delete(youtubeConfig).where(eq(youtubeConfig.id, id));
  }

  async getYouTubeTranscriptions(limit = 50, offset = 0, search?: string, mediaType?: string, parsed?: string): Promise<{ transcriptions: YouTubeTranscription[], total: number }> {
    // Filter by media type if specified, otherwise default to YouTube transcriptions
    let mediaTypeCondition;
    if (mediaType) {
      mediaTypeCondition = eq(youtubeTranscriptionsAlt.mediaType, mediaType);
    } else {
      // Default: show YouTube transcriptions (media_type='YouTube' or null for existing records)
      mediaTypeCondition = or(
        eq(youtubeTranscriptionsAlt.mediaType, 'YouTube'),
        isNull(youtubeTranscriptionsAlt.mediaType)
      );
    }

    const conditionsArray = [mediaTypeCondition];

    if (search) {
      conditionsArray.push(like(youtubeTranscriptionsAlt.title, `%${search}%`));
    }

    if (parsed === 'false') {
      conditionsArray.push(isNull(youtubeTranscriptionsAlt.summary));
    } else if (parsed === 'true') {
      conditionsArray.push(sql`${youtubeTranscriptionsAlt.summary} IS NOT NULL`);
    }

    const conditions = conditionsArray.length > 1 ? and(...conditionsArray) : conditionsArray[0];

    const [transcriptions, totalResult] = await Promise.all([
      db.select().from(youtubeTranscriptionsAlt)
        .where(conditions)
        .orderBy(desc(youtubeTranscriptionsAlt.id))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(youtubeTranscriptionsAlt).where(conditions)
    ]);

    return { transcriptions, total: totalResult[0].count };
  }

  async updateYouTubeTranscription(videoId: string, transcription: Partial<InsertYouTubeTranscription>): Promise<YouTubeTranscription> {
    const [updatedTranscription] = await db
      .update(youtubeTranscriptionsAlt)
      .set(transcription)
      .where(eq(youtubeTranscriptionsAlt.videoId, videoId))
      .returning();
    return updatedTranscription;
  }

  async insertYouTubeTranscription(transcription: InsertYouTubeTranscription): Promise<YouTubeTranscription> {
    // Check if transcription already exists for this video
    const existing = await db.select().from(youtubeTranscriptionsAlt)
      .where(eq(youtubeTranscriptionsAlt.videoId, transcription.videoId!))
      .limit(1);
    
    if (existing.length > 0) {
      // Update existing transcription
      const [updatedTranscription] = await db
        .update(youtubeTranscriptionsAlt)
        .set(transcription)
        .where(eq(youtubeTranscriptionsAlt.videoId, transcription.videoId!))
        .returning();
      return updatedTranscription;
    } else {
      // Insert new transcription
      const [newTranscription] = await db.insert(youtubeTranscriptionsAlt)
        .values(transcription)
        .returning();
      return newTranscription;
    }
  }

  // Podcast operations - now fetching from YouTube transcriptions table
  async getPodcasts(limit = 50, offset = 0, search?: string): Promise<{ podcasts: YouTubeTranscription[], total: number }> {
    const conditions = search 
      ? and(
          eq(youtubeTranscriptionsAlt.mediaType, 'Podcast'),
          like(youtubeTranscriptionsAlt.title, `%${search}%`),
        )
      : eq(youtubeTranscriptionsAlt.mediaType, 'Podcast');

    const [podcasts, totalResult] = await Promise.all([
      db.select().from(youtubeTranscriptionsAlt)
        .where(conditions)
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(youtubeTranscriptionsAlt).where(conditions)
    ]);

    return { podcasts, total: totalResult[0].count };
  }

  async getPodcast(videoid: string): Promise<YouTubeTranscription | undefined> {
    const [podcast] = await db.select().from(youtubeTranscriptionsAlt)
      .where(and(
        eq(youtubeTranscriptionsAlt.videoId, videoid),
        eq(youtubeTranscriptionsAlt.mediaType, 'Podcast')
      ));
    return podcast || undefined;
  }


  // Podcast creation methods now redirect to YouTube transcriptions
  async createPodcast(podcast: InsertYouTubeTranscription): Promise<YouTubeTranscription> {
    return await this.insertYouTubeTranscription(podcast);
  }

  async createPodcastData(podcast: InsertYouTubeTranscription): Promise<YouTubeTranscription> {
    return await this.insertYouTubeTranscription(podcast);
  }

  async updatePodcast(videoid: string, podcast: Partial<InsertYouTubeTranscription>): Promise<YouTubeTranscription> {
    return await this.updateYouTubeTranscription(videoid, podcast);
  }

  async deletePodcast(videoid: string): Promise<void> {
    await db.delete(youtubeTranscriptionsAlt)
      .where(and(
        eq(youtubeTranscriptionsAlt.videoId, videoid),
        eq(youtubeTranscriptionsAlt.mediaType, 'Podcast')
      ));
  }

  async getPodcastsConfig(): Promise<PodcastsConfig[]> {
    return await db.select().from(podcastsConfig).orderBy(desc(podcastsConfig.createdAt));
  }

  async getPodcastsConfigs(): Promise<PodcastsConfig[]> {
    return this.getPodcastsConfig();
  }

  async createPodcastsConfig(config: InsertPodcastsConfig): Promise<PodcastsConfig> {
    const [newConfig] = await db.insert(podcastsConfig).values(config).returning();
    return newConfig;
  }

  async updatePodcastsConfig(name: string, config: Partial<InsertPodcastsConfig>): Promise<PodcastsConfig> {
    const [updated] = await db.update(podcastsConfig)
      .set(config)
      .where(eq(podcastsConfig.name, name))
      .returning();
    return updated;
  }

  async deletePodcastsConfig(name: string): Promise<void> {
    await db.delete(podcastsConfig).where(eq(podcastsConfig.name, name));
  }

  // Schedule config operations
  async getScheduleConfigs(jobType?: string): Promise<ScheduleConfig[]> {
    if (jobType) {
      return await db.select().from(scheduleConfig)
        .where(eq(scheduleConfig.jobType, jobType))
        .orderBy(desc(scheduleConfig.createdAt));
    }
    return await db.select().from(scheduleConfig).orderBy(desc(scheduleConfig.createdAt));
  }

  async createScheduleConfig(config: InsertScheduleConfig): Promise<ScheduleConfig> {
    const [newConfig] = await db.insert(scheduleConfig).values(config).returning();
    return newConfig;
  }

  async updateScheduleConfig(id: number, config: Partial<InsertScheduleConfig>): Promise<ScheduleConfig> {
    const [updated] = await db.update(scheduleConfig)
      .set(config)
      .where(eq(scheduleConfig.id, id))
      .returning();
    return updated;
  }

  async deleteScheduleConfig(id: number): Promise<void> {
    await db.delete(scheduleConfig).where(eq(scheduleConfig.id, id));
  }

  async updateScheduleLastRun(id: number): Promise<void> {
    await db.update(scheduleConfig)
      .set({ lastRun: new Date() })
      .where(eq(scheduleConfig.id, id));
  }

  // Import flow operations
  async getImportFlows(limit: number = 20): Promise<ImportFlow[]> {
    return await db.select()
      .from(importFlows)
      .orderBy(desc(importFlows.startTime))
      .limit(limit);
  }

  async getImportFlow(id: string): Promise<ImportFlow | undefined> {
    const [flow] = await db.select()
      .from(importFlows)
      .where(eq(importFlows.id, id));
    return flow;
  }

  async createImportFlow(flow: InsertImportFlow): Promise<ImportFlow> {
    const [newFlow] = await db.insert(importFlows).values(flow).returning();
    return newFlow;
  }

  async updateImportFlow(id: string, flow: Partial<InsertImportFlow>): Promise<ImportFlow> {
    const [updated] = await db.update(importFlows)
      .set(flow)
      .where(eq(importFlows.id, id))
      .returning();
    return updated;
  }

  async deleteImportFlow(id: string): Promise<void> {
    await db.delete(importFlows).where(eq(importFlows.id, id));
  }

  async cleanupStuckImportFlows(): Promise<void> {
    await db.update(importFlows)
      .set({ 
        status: 'failed',
        endTime: new Date()
      })
      .where(and(
        eq(importFlows.status, 'running'),
        isNull(importFlows.endTime)
      ));
  }

  // Analytics
  async getDashboardStats(): Promise<{
    tweetsTotal: number;
    youtubeTotal: number;
    youtubeTranscriptionsTotal: number;
    tiktokTotal: number;
    tiktokTranscriptionsTotal: number;
    podcastsTotal: number;
  }> {
    const [tweetsCount, youtubeCount, youtubeTranscriptionsCount, tiktokCount, tiktokTranscriptionsCount, podcastsCount] = await Promise.all([
      db.select({ count: count() }).from(youtubeTranscriptionsAlt).where(eq(youtubeTranscriptionsAlt.mediaType, 'Twitter')),
      db.select({ count: count() }).from(youtubeVideos),
      db.select({ count: count() }).from(youtubeTranscriptionsAlt).where(or(eq(youtubeTranscriptionsAlt.mediaType, 'YouTube'), isNull(youtubeTranscriptionsAlt.mediaType))),
      db.select({ count: count() }).from(tiktokVideos),
      db.select({ count: count() }).from(tiktokTranscriptions),
      db.select({ count: count() }).from(youtubeTranscriptionsAlt).where(eq(youtubeTranscriptionsAlt.mediaType, 'Podcast')),
    ]);

    return {
      tweetsTotal: tweetsCount[0].count,
      youtubeTotal: youtubeCount[0].count,
      youtubeTranscriptionsTotal: youtubeTranscriptionsCount[0].count,
      tiktokTotal: tiktokCount[0].count,
      tiktokTranscriptionsTotal: tiktokTranscriptionsCount[0].count,
      podcastsTotal: podcastsCount[0].count,
    };
  }
}

export const storage = new DatabaseStorage();
