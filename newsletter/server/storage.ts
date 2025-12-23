import { 
  linkedin, 
  podcastData, 
  tweets, 
  youtubeTranscriptionsAlt, 
  youtubeVideos,
  news,
  users,
  linkedinConfig,
  youtubeConfig,
  tweetsConfig,
  podcastsConfig,
  tiktokConfig,
  tiktokVideos,
  tiktokTranscriptions,
  type LinkedIn,
  type InsertLinkedIn,
  type PodcastData,
  type InsertPodcastData,
  type Tweet,
  type InsertTweet,
  type YoutubeTranscriptionAlt,
  type InsertYoutubeTranscriptionAlt,
  type YoutubeVideo,
  type InsertYoutubeVideo,
  type News,
  type InsertNews,
  type User,
  type InsertUser,
  type LinkedinConfig,
  type InsertLinkedinConfig,
  type YoutubeConfig,
  type InsertYoutubeConfig,
  type TweetsConfig,
  type InsertTweetsConfig,
  type PodcastsConfig,
  type InsertPodcastsConfig,
  type TiktokConfig,
  type InsertTiktokConfig,
  type TiktokVideo,
  type InsertTiktokVideo,
  type TiktokTranscription,
  type InsertTiktokTranscription
} from "@shared/schema";
import { db } from "./db";
import { eq, ilike, or, and, ne, isNotNull, count, desc, asc, inArray } from "drizzle-orm";
import createMemoryStore from "memorystore";
import session from "express-session";

export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Session store
  sessionStore: any;

  // LinkedIn methods
  getLinkedinPosts(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: LinkedIn[]; total: number }>;
  getLinkedinPost(postUrn: string): Promise<LinkedIn | undefined>;
  createLinkedinPost(post: InsertLinkedIn): Promise<LinkedIn>;
  updateLinkedinPost(postUrn: string, post: Partial<InsertLinkedIn>): Promise<LinkedIn | undefined>;
  deleteLinkedinPost(postUrn: string): Promise<boolean>;
  getLinkedinCount(): Promise<number>;

  // Podcast methods
  getPodcastData(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: PodcastData[]; total: number }>;
  getPodcastEpisode(episodeGuid: string): Promise<PodcastData | undefined>;
  getPodcastEpisodesByIds(episodeIds: string[]): Promise<PodcastData[]>;
  createPodcastEpisode(episode: InsertPodcastData): Promise<PodcastData>;
  updatePodcastEpisode(episodeGuid: string, episode: Partial<InsertPodcastData>): Promise<PodcastData | undefined>;
  deletePodcastEpisode(episodeGuid: string): Promise<boolean>;
  getPodcastCount(): Promise<number>;

  // Tweet methods
  getTweets(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: Tweet[]; total: number }>;
  getTweet(id: number): Promise<Tweet | undefined>;
  createTweet(tweet: InsertTweet): Promise<Tweet>;
  updateTweet(id: number, tweet: Partial<InsertTweet>): Promise<Tweet | undefined>;
  deleteTweet(id: number): Promise<boolean>;
  getTweetCount(): Promise<number>;

  // YouTube transcription methods
  getYoutubeTranscriptions(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: YoutubeTranscriptionAlt[]; total: number }>;
  getYoutubeTranscription(videoid: string): Promise<YoutubeTranscriptionAlt | undefined>;
  createYoutubeTranscription(transcription: InsertYoutubeTranscriptionAlt): Promise<YoutubeTranscriptionAlt>;
  updateYoutubeTranscription(videoid: string, transcription: Partial<InsertYoutubeTranscriptionAlt>): Promise<YoutubeTranscriptionAlt | undefined>;
  deleteYoutubeTranscription(videoid: string): Promise<boolean>;
  getYoutubeTranscriptionCount(): Promise<number>;
  getYoutubeVideoSummaries(videoIds: string[]): Promise<{ videoid: string; summary: string | null }[]>;
  getAllVideoSummaries(): Promise<{ videoid: string; summary: string | null }[]>;

  // YouTube video methods
  getYoutubeVideos(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    unparsedOnly?: boolean;
  }): Promise<{ data: YoutubeVideo[]; total: number }>;
  getYoutubeVideo(videoid: string): Promise<YoutubeVideo | undefined>;
  createYoutubeVideo(video: InsertYoutubeVideo): Promise<YoutubeVideo>;
  updateYoutubeVideo(videoid: string, video: Partial<InsertYoutubeVideo>): Promise<YoutubeVideo | undefined>;
  deleteYoutubeVideo(videoid: string): Promise<boolean>;
  getYoutubeVideoCount(): Promise<number>;

  // Dashboard stats
  getDashboardStats(): Promise<{
    linkedin: number;
    podcasts: number;
    tweets: number;
    transcriptions: number;
    videos: number;
    tiktokTranscriptions: number;
    tiktokVideos: number;
  }>;

  // Trending terms analysis
  getTrendingTerms(customExcludedWords?: string[]): Promise<{
    linkedin: Array<{ term: string; count: number; posts: LinkedIn[] }>;
    podcasts: Array<{ term: string; count: number; episodes: PodcastData[] }>;
    tweets: Array<{ term: string; count: number; tweets: Tweet[] }>;
    transcriptions: Array<{ term: string; count: number; transcriptions: YoutubeTranscriptionAlt[] }>;
    tiktokTranscriptions: Array<{ term: string; count: number; tiktokTranscriptions: TiktokTranscription[] }>;
  }>;

  // Global search
  globalSearch(query: string): Promise<{
    linkedin: LinkedIn[];
    podcasts: PodcastData[];
    tweets: Tweet[];
    transcriptions: YoutubeTranscriptionAlt[];
    videos: YoutubeVideo[];
    tiktokTranscriptions: TiktokTranscription[];
  }>;

  // News methods
  saveNews(newsData: InsertNews): Promise<News>;
  getNews(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: News[]; total: number }>;
  getNewsByWeeks(): Promise<{ [weekYear: string]: News[] }>;

  // Datasource config methods
  getLinkedinConfigs(): Promise<LinkedinConfig[]>;
  getLinkedinConfig(id: number): Promise<LinkedinConfig | undefined>;
  createLinkedinConfig(config: InsertLinkedinConfig): Promise<LinkedinConfig>;
  updateLinkedinConfig(id: number, config: Partial<InsertLinkedinConfig>): Promise<LinkedinConfig | undefined>;
  deleteLinkedinConfig(id: number): Promise<boolean>;

  getYoutubeConfigs(): Promise<YoutubeConfig[]>;
  getYoutubeConfig(id: number): Promise<YoutubeConfig | undefined>;
  createYoutubeConfig(config: InsertYoutubeConfig): Promise<YoutubeConfig>;
  updateYoutubeConfig(id: number, config: Partial<InsertYoutubeConfig>): Promise<YoutubeConfig | undefined>;
  deleteYoutubeConfig(id: number): Promise<boolean>;

  getTweetsConfigs(): Promise<TweetsConfig[]>;
  getTweetsConfig(id: number): Promise<TweetsConfig | undefined>;
  createTweetsConfig(config: InsertTweetsConfig): Promise<TweetsConfig>;
  updateTweetsConfig(id: number, config: Partial<InsertTweetsConfig>): Promise<TweetsConfig | undefined>;
  deleteTweetsConfig(id: number): Promise<boolean>;

  getPodcastsConfigs(): Promise<PodcastsConfig[]>;
  getPodcastsConfig(id: number): Promise<PodcastsConfig | undefined>;
  createPodcastsConfig(config: InsertPodcastsConfig): Promise<PodcastsConfig>;
  updatePodcastsConfig(id: number, config: Partial<InsertPodcastsConfig>): Promise<PodcastsConfig | undefined>;
  deletePodcastsConfig(id: number): Promise<boolean>;

  getTiktokConfigs(): Promise<TiktokConfig[]>;
  getTiktokConfig(id: number): Promise<TiktokConfig | undefined>;
  createTiktokConfig(config: InsertTiktokConfig): Promise<TiktokConfig>;
  updateTiktokConfig(id: number, config: Partial<InsertTiktokConfig>): Promise<TiktokConfig | undefined>;
  deleteTiktokConfig(id: number): Promise<boolean>;

  // TikTok videos methods
  getTiktokVideos(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    unparsedOnly?: boolean;
  }): Promise<{ data: TiktokVideo[]; total: number }>;
  getTiktokVideo(videoid: string): Promise<TiktokVideo | undefined>;
  createTiktokVideo(video: InsertTiktokVideo): Promise<TiktokVideo>;
  updateTiktokVideo(videoid: string, video: Partial<InsertTiktokVideo>): Promise<TiktokVideo | undefined>;
  deleteTiktokVideo(videoid: string): Promise<boolean>;
  getTiktokVideoCount(): Promise<number>;

  // TikTok transcriptions methods
  getTiktokTranscriptions(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: TiktokTranscription[]; total: number }>;
  getTiktokTranscription(videourl: string): Promise<TiktokTranscription | undefined>;
  createTiktokTranscription(transcription: InsertTiktokTranscription): Promise<TiktokTranscription>;
  updateTiktokTranscription(videourl: string, transcription: Partial<InsertTiktokTranscription>): Promise<TiktokTranscription | undefined>;
  deleteTiktokTranscription(videourl: string): Promise<boolean>;
  getTiktokTranscriptionCount(): Promise<number>;

  // Influencers methods
  getInfluencers(): Promise<Array<{
    name: string;
    platform: string;
    topic?: string;
    url?: string;
    content_summary?: string;
  }>>;
  getInfluencerByName(name: string): Promise<{
    name: string;
    platform: string;
    topic?: string;
    url?: string;
    content_summary?: string;
  } | undefined>;
}

export class DatabaseStorage implements IStorage {
  sessionStore: any;

  constructor() {
    // Initialize session store
    const MemoryStore = createMemoryStore(session);
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000,
    });
  }
  // User methods
  async getUser(id: number): Promise<User | undefined> {
    try {
      const [user] = await db.select().from(users).where(eq(users.id, id));
      return user || undefined;
    } catch (error) {
      console.error('Error getting user:', error);
      return undefined;
    }
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    try {
      const [user] = await db.select().from(users).where(eq(users.username, username));
      return user || undefined;
    } catch (error) {
      console.error('Error getting user by username:', error);
      return undefined;
    }
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  // LinkedIn methods
  async getLinkedinPosts(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: LinkedIn[]; total: number }> {
    const { page = 1, limit = 50, search = '', sortBy = 'created_at', sortOrder = 'desc' } = options;
    const offset = (page - 1) * limit;
    
    try {
      let query = db.select().from(linkedin);
      let countQuery = db.select({ count: count() }).from(linkedin);

      if (search) {
        const searchCondition = or(
          ilike(linkedin.author_name, `%${search}%`),
          ilike(linkedin.text_content, `%${search}%`)
        );
        query = query.where(searchCondition);
        countQuery = countQuery.where(searchCondition);
      }

      // Simple ordering by created_at for now
      query = query.orderBy(sortOrder === 'asc' ? asc(linkedin.created_at) : desc(linkedin.created_at));

      const [data, [{ count: total }]] = await Promise.all([
        query.limit(limit).offset(offset),
        countQuery
      ]);

      return { data, total };
    } catch (error) {
      console.error('Error getting LinkedIn posts:', error);
      return { data: [], total: 0 };
    }
  }

  async getLinkedinPost(postUrn: string): Promise<LinkedIn | undefined> {
    try {
      const [post] = await db.select().from(linkedin).where(eq(linkedin.post_urn, postUrn));
      return post || undefined;
    } catch (error) {
      console.error('Error getting LinkedIn post:', error);
      return undefined;
    }
  }

  async createLinkedinPost(post: InsertLinkedIn): Promise<LinkedIn> {
    const [created] = await db.insert(linkedin).values(post).returning();
    return created;
  }

  async updateLinkedinPost(postUrn: string, post: Partial<InsertLinkedIn>): Promise<LinkedIn | undefined> {
    try {
      const [updated] = await db
        .update(linkedin)
        .set({ ...post, updated_at: new Date() })
        .where(eq(linkedin.post_urn, postUrn))
        .returning();
      return updated || undefined;
    } catch (error) {
      console.error('Error updating LinkedIn post:', error);
      return undefined;
    }
  }

  async deleteLinkedinPost(postUrn: string): Promise<boolean> {
    try {
      await db.delete(linkedin).where(eq(linkedin.post_urn, postUrn));
      return true;
    } catch (error) {
      console.error('Error deleting LinkedIn post:', error);
      return false;
    }
  }

  async getLinkedinCount(): Promise<number> {
    try {
      const [{ count: total }] = await db.select({ count: count() }).from(linkedin);
      return total;
    } catch (error) {
      console.error('Error getting LinkedIn count:', error);
      return 0;
    }
  }

  // Podcast methods
  async getPodcastData(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: PodcastData[]; total: number }> {
    const { page = 1, limit = 50, search = '' } = options;
    const offset = (page - 1) * limit;
    
    try {
      let query = db.select().from(podcastData);
      let countQuery = db.select({ count: count() }).from(podcastData);

      if (search) {
        const searchCondition = or(
          ilike(podcastData.feed_title, `%${search}%`),
          ilike(podcastData.episode_title, `%${search}%`)
        );
        query = query.where(searchCondition);
        countQuery = countQuery.where(searchCondition);
      }

      const [data, [{ count: total }]] = await Promise.all([
        query.limit(limit).offset(offset),
        countQuery
      ]);

      return { data, total };
    } catch (error) {
      console.error('Error getting podcast data:', error);
      return { data: [], total: 0 };
    }
  }

  async getPodcastEpisode(episodeGuid: string): Promise<PodcastData | undefined> {
    try {
      const [episode] = await db.select().from(podcastData).where(eq(podcastData.episode_guid, episodeGuid));
      return episode || undefined;
    } catch (error) {
      console.error('Error getting podcast episode:', error);
      return undefined;
    }
  }

  async getPodcastEpisodesByIds(episodeIds: string[]): Promise<PodcastData[]> {
    try {
      if (episodeIds.length === 0) {
        return [];
      }
      
      const episodes = await db
        .select()
        .from(podcastData)
        .where(inArray(podcastData.episode_guid, episodeIds));
      
      return episodes;
    } catch (error) {
      console.error('Error getting podcast episodes by IDs:', error);
      return [];
    }
  }

  async createPodcastEpisode(episode: InsertPodcastData): Promise<PodcastData> {
    const [created] = await db.insert(podcastData).values(episode).returning();
    return created;
  }

  async updatePodcastEpisode(episodeGuid: string, episode: Partial<InsertPodcastData>): Promise<PodcastData | undefined> {
    try {
      const [updated] = await db
        .update(podcastData)
        .set(episode)
        .where(eq(podcastData.episode_guid, episodeGuid))
        .returning();
      return updated || undefined;
    } catch (error) {
      console.error('Error updating podcast episode:', error);
      return undefined;
    }
  }

  async deletePodcastEpisode(episodeGuid: string): Promise<boolean> {
    try {
      await db.delete(podcastData).where(eq(podcastData.episode_guid, episodeGuid));
      return true;
    } catch (error) {
      console.error('Error deleting podcast episode:', error);
      return false;
    }
  }

  async getPodcastCount(): Promise<number> {
    try {
      const [{ count: total }] = await db.select({ count: count() }).from(podcastData);
      return total;
    } catch (error) {
      console.error('Error getting podcast count:', error);
      return 0;
    }
  }

  // Tweet methods  
  async getTweets(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: Tweet[]; total: number }> {
    const { page = 1, limit = 50, search = '', sortOrder = 'desc' } = options;
    const offset = (page - 1) * limit;
    
    try {
      let query = db.select().from(tweets);
      let countQuery = db.select({ count: count() }).from(tweets);

      if (search) {
        const searchCondition = or(
          ilike(tweets.author_name, `%${search}%`),
          ilike(tweets.full_text, `%${search}%`)
        );
        query = query.where(searchCondition);
        countQuery = countQuery.where(searchCondition);
      }

      query = query.orderBy(sortOrder === 'asc' ? asc(tweets.created_at) : desc(tweets.created_at));

      const [data, [{ count: total }]] = await Promise.all([
        query.limit(limit).offset(offset),
        countQuery
      ]);

      return { data, total };
    } catch (error) {
      console.error('Error getting tweets:', error);
      return { data: [], total: 0 };
    }
  }

  async getTweet(id: number): Promise<Tweet | undefined> {
    try {
      const [tweet] = await db.select().from(tweets).where(eq(tweets.id, id));
      return tweet || undefined;
    } catch (error) {
      console.error('Error getting tweet:', error);
      return undefined;
    }
  }

  async createTweet(tweet: InsertTweet): Promise<Tweet> {
    const [created] = await db.insert(tweets).values(tweet).returning();
    return created;
  }

  async updateTweet(id: number, tweet: Partial<InsertTweet>): Promise<Tweet | undefined> {
    try {
      const [updated] = await db
        .update(tweets)
        .set(tweet)
        .where(eq(tweets.id, id))
        .returning();
      return updated || undefined;
    } catch (error) {
      console.error('Error updating tweet:', error);
      return undefined;
    }
  }

  async deleteTweet(id: number): Promise<boolean> {
    try {
      await db.delete(tweets).where(eq(tweets.id, id));
      return true;
    } catch (error) {
      console.error('Error deleting tweet:', error);
      return false;
    }
  }

  async getTweetCount(): Promise<number> {
    try {
      const [{ count: total }] = await db.select({ count: count() }).from(tweets);
      return total;
    } catch (error) {
      console.error('Error getting tweet count:', error);
      return 0;
    }
  }

  // YouTube transcription methods
  async getYoutubeTranscriptions(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: YoutubeTranscriptionAlt[]; total: number }> {
    const { page = 1, limit = 50, search = '', sortOrder = 'desc' } = options;
    const offset = (page - 1) * limit;
    
    try {
      let query = db.select().from(youtubeTranscriptionsAlt);
      let countQuery = db.select({ count: count() }).from(youtubeTranscriptionsAlt);

      if (search) {
        const searchCondition = or(
          ilike(youtubeTranscriptionsAlt.videoid, `%${search}%`),
          ilike(youtubeTranscriptionsAlt.transcription, `%${search}%`)
        );
        query = query.where(searchCondition);
        countQuery = countQuery.where(searchCondition);
      }

      query = query.orderBy(sortOrder === 'asc' ? asc(youtubeTranscriptionsAlt.created_time) : desc(youtubeTranscriptionsAlt.created_time));

      const [data, [{ count: total }]] = await Promise.all([
        query.limit(limit).offset(offset),
        countQuery
      ]);

      return { data, total };
    } catch (error) {
      console.error('Error getting YouTube transcriptions:', error);
      return { data: [], total: 0 };
    }
  }

  async getYoutubeTranscription(videoid: string): Promise<YoutubeTranscriptionAlt | undefined> {
    try {
      const [transcription] = await db.select().from(youtubeTranscriptionsAlt).where(eq(youtubeTranscriptionsAlt.videoid, videoid));
      return transcription || undefined;
    } catch (error) {
      console.error('Error getting YouTube transcription:', error);
      return undefined;
    }
  }

  async createYoutubeTranscription(transcription: InsertYoutubeTranscriptionAlt): Promise<YoutubeTranscriptionAlt> {
    const [created] = await db.insert(youtubeTranscriptionsAlt).values(transcription).returning();
    return created;
  }

  async updateYoutubeTranscription(videoid: string, transcription: Partial<InsertYoutubeTranscriptionAlt>): Promise<YoutubeTranscriptionAlt | undefined> {
    try {
      const [updated] = await db
        .update(youtubeTranscriptionsAlt)
        .set(transcription)
        .where(eq(youtubeTranscriptionsAlt.videoid, videoid))
        .returning();
      return updated || undefined;
    } catch (error) {
      console.error('Error updating YouTube transcription:', error);
      return undefined;
    }
  }

  async deleteYoutubeTranscription(videoid: string): Promise<boolean> {
    try {
      await db.delete(youtubeTranscriptionsAlt).where(eq(youtubeTranscriptionsAlt.videoid, videoid));
      return true;
    } catch (error) {
      console.error('Error deleting YouTube transcription:', error);
      return false;
    }
  }

  async getYoutubeTranscriptionCount(): Promise<number> {
    try {
      const [{ count: total }] = await db.select({ count: count() }).from(youtubeTranscriptionsAlt);
      return total;
    } catch (error) {
      console.error('Error getting YouTube transcription count:', error);
      return 0;
    }
  }

  async getYoutubeVideoSummaries(videoIds: string[]): Promise<{ videoid: string; summary: string | null }[]> {
    try {
      if (videoIds.length === 0) {
        return [];
      }
      
      console.log('Storage: Querying database for video IDs:', videoIds.slice(0, 5));
      
      const summaries = await db
        .select({
          videoid: youtubeTranscriptionsAlt.videoid,
          summary: youtubeTranscriptionsAlt.summary
        })
        .from(youtubeTranscriptionsAlt)
        .where(inArray(youtubeTranscriptionsAlt.videoid, videoIds));
      
      console.log('Storage: Query returned', summaries.length, 'results');
      if (summaries.length > 0) {
        console.log('Storage: First result:', summaries[0]);
      }
      
      return summaries;
    } catch (error) {
      console.error('Error getting YouTube video summaries:', error);
      return [];
    }
  }

  async getAllVideoSummaries(): Promise<{ videoid: string; summary: string | null }[]> {
    try {
      console.log('Storage: Fetching all video summaries from database');
      
      const summaries = await db
        .select({
          videoid: youtubeTranscriptionsAlt.videoid,
          summary: youtubeTranscriptionsAlt.summary
        })
        .from(youtubeTranscriptionsAlt)
        .where(isNotNull(youtubeTranscriptionsAlt.summary));
      
      console.log('Storage: Found', summaries.length, 'total video summaries');
      return summaries;
    } catch (error) {
      console.error('Error getting all YouTube video summaries:', error);
      return [];
    }
  }

  // YouTube video methods
  async getYoutubeVideos(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    unparsedOnly?: boolean;
  }): Promise<{ data: YoutubeVideo[]; total: number }> {
    const { page = 1, limit = 50, search = '', sortOrder = 'desc', unparsedOnly = false } = options;
    const offset = (page - 1) * limit;
    
    try {
      let query = db.select().from(youtubeVideos);
      let countQuery = db.select({ count: count() }).from(youtubeVideos);

      // Filter conditions
      const conditions = [];
      
      if (unparsedOnly) {
        conditions.push(eq(youtubeVideos.parsed, false));
      }

      if (search) {
        conditions.push(or(
          ilike(youtubeVideos.videoid, `%${search}%`),
          ilike(youtubeVideos.url, `%${search}%`)
        ));
      }

      if (conditions.length > 0) {
        const whereCondition = conditions.length === 1 ? conditions[0] : and(...conditions);
        query = query.where(whereCondition);
        countQuery = countQuery.where(whereCondition);
      }

      query = query.orderBy(sortOrder === 'asc' ? asc(youtubeVideos.createdat) : desc(youtubeVideos.createdat));

      const [data, [{ count: total }]] = await Promise.all([
        query.limit(limit).offset(offset),
        countQuery
      ]);

      return { data, total };
    } catch (error) {
      console.error('Error getting YouTube videos:', error);
      return { data: [], total: 0 };
    }
  }

  async getYoutubeVideo(videoid: string): Promise<YoutubeVideo | undefined> {
    try {
      const [video] = await db.select().from(youtubeVideos).where(eq(youtubeVideos.videoid, videoid));
      return video || undefined;
    } catch (error) {
      console.error('Error getting YouTube video:', error);
      return undefined;
    }
  }

  async createYoutubeVideo(video: InsertYoutubeVideo): Promise<YoutubeVideo> {
    const [created] = await db.insert(youtubeVideos).values(video).returning();
    return created;
  }

  async updateYoutubeVideo(videoid: string, video: Partial<InsertYoutubeVideo>): Promise<YoutubeVideo | undefined> {
    try {
      const [updated] = await db
        .update(youtubeVideos)
        .set(video)
        .where(eq(youtubeVideos.videoid, videoid))
        .returning();
      return updated || undefined;
    } catch (error) {
      console.error('Error updating YouTube video:', error);
      return undefined;
    }
  }

  async deleteYoutubeVideo(videoid: string): Promise<boolean> {
    try {
      await db.delete(youtubeVideos).where(eq(youtubeVideos.videoid, videoid));
      return true;
    } catch (error) {
      console.error('Error deleting YouTube video:', error);
      return false;
    }
  }

  async getYoutubeVideoCount(): Promise<number> {
    try {
      const [{ count: total }] = await db.select({ count: count() }).from(youtubeVideos);
      return total;
    } catch (error) {
      console.error('Error getting YouTube video count:', error);
      return 0;
    }
  }



  // TikTok videos methods
  async getTiktokVideos(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    unparsedOnly?: boolean;
  }): Promise<{ data: any[]; total: number }> {
    const { page = 1, limit = 50, search = '', sortBy = 'createdat', sortOrder = 'desc', unparsedOnly = false } = options;
    
    try {
      const offset = (page - 1) * limit;
      
      let query = db.select().from(tiktokVideos);
      let countQuery = db.select({ count: count() }).from(tiktokVideos);

      if (unparsedOnly) {
        query = query.where(eq(tiktokVideos.parsed, false));
        countQuery = countQuery.where(eq(tiktokVideos.parsed, false));
      }

      if (search) {
        const searchCondition = or(
          ilike(tiktokVideos.videoid, `%${search}%`),
          ilike(tiktokVideos.url, `%${search}%`)
        );
        query = query.where(searchCondition);
        countQuery = countQuery.where(searchCondition);
      }

      if (sortBy === 'createdat') {
        query = sortOrder === 'desc' 
          ? query.orderBy(desc(tiktokVideos.createdat))
          : query.orderBy(asc(tiktokVideos.createdat));
      }

      const [data, [{ count: total }]] = await Promise.all([
        query.limit(limit).offset(offset),
        countQuery
      ]);

      return { data, total };
    } catch (error) {
      console.error('Error getting TikTok videos:', error);
      return { data: [], total: 0 };
    }
  }

  async getTiktokVideo(videoid: string): Promise<any | undefined> {
    try {
      const [video] = await db.select().from(tiktokVideos).where(eq(tiktokVideos.videoid, videoid));
      return video || undefined;
    } catch (error) {
      console.error('Error getting TikTok video:', error);
      return undefined;
    }
  }

  async createTiktokVideo(video: InsertTiktokVideo): Promise<TiktokVideo> {
    const [created] = await db.insert(tiktokVideos).values(video).returning();
    return created;
  }

  async updateTiktokVideo(videoid: string, video: Partial<InsertTiktokVideo>): Promise<TiktokVideo | undefined> {
    try {
      const [updated] = await db
        .update(tiktokVideos)
        .set(video)
        .where(eq(tiktokVideos.videoid, videoid))
        .returning();
      return updated || undefined;
    } catch (error) {
      console.error('Error updating TikTok video:', error);
      return undefined;
    }
  }

  async deleteTiktokVideo(videoid: string): Promise<boolean> {
    try {
      await db.delete(tiktokVideos).where(eq(tiktokVideos.videoid, videoid));
      return true;
    } catch (error) {
      console.error('Error deleting TikTok video:', error);
      return false;
    }
  }

  async getTiktokVideoCount(): Promise<number> {
    try {
      const [{ count: total }] = await db.select({ count: count() }).from(tiktokVideos);
      return total;
    } catch (error) {
      console.error('Error getting TikTok video count:', error);
      return 0;
    }
  }

  // TikTok transcriptions methods
  async getTiktokTranscriptions(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: TiktokTranscription[]; total: number }> {
    const { page = 1, limit = 50, search, sortBy = 'videourl', sortOrder = 'desc' } = options;
    const offset = (page - 1) * limit;

    let query = db.select().from(tiktokTranscriptions);
    let countQuery = db.select({ count: count() }).from(tiktokTranscriptions);

    if (search) {
      const searchCondition = or(
        ilike(tiktokTranscriptions.title, `%${search}%`),
        ilike(tiktokTranscriptions.description, `%${search}%`),
        ilike(tiktokTranscriptions.transcription, `%${search}%`),
        ilike(tiktokTranscriptions.videourl, `%${search}%`)
      );
      query = query.where(searchCondition);
      countQuery = countQuery.where(searchCondition);
    }

    const [data, [{ count: total }]] = await Promise.all([
      query
        .orderBy(sortOrder === 'asc' ? asc(tiktokTranscriptions[sortBy as keyof typeof tiktokTranscriptions._.columns]) : desc(tiktokTranscriptions[sortBy as keyof typeof tiktokTranscriptions._.columns]))
        .limit(limit)
        .offset(offset),
      countQuery
    ]);

    return { data, total };
  }

  async getTiktokTranscription(videourl: string): Promise<TiktokTranscription | undefined> {
    try {
      const [transcription] = await db
        .select()
        .from(tiktokTranscriptions)
        .where(eq(tiktokTranscriptions.videourl, videourl));
      return transcription || undefined;
    } catch (error) {
      console.error('Error getting TikTok transcription:', error);
      return undefined;
    }
  }

  async createTiktokTranscription(transcription: InsertTiktokTranscription): Promise<TiktokTranscription> {
    const [created] = await db.insert(tiktokTranscriptions).values(transcription).returning();
    return created;
  }

  async updateTiktokTranscription(videourl: string, transcription: Partial<InsertTiktokTranscription>): Promise<TiktokTranscription | undefined> {
    try {
      const [updated] = await db
        .update(tiktokTranscriptions)
        .set(transcription)
        .where(eq(tiktokTranscriptions.videourl, videourl))
        .returning();
      return updated || undefined;
    } catch (error) {
      console.error('Error updating TikTok transcription:', error);
      return undefined;
    }
  }

  async deleteTiktokTranscription(videourl: string): Promise<boolean> {
    try {
      await db.delete(tiktokTranscriptions).where(eq(tiktokTranscriptions.videourl, videourl));
      return true;
    } catch (error) {
      console.error('Error deleting TikTok transcription:', error);
      return false;
    }
  }

  async getTiktokTranscriptionCount(): Promise<number> {
    try {
      const [{ count: total }] = await db.select({ count: count() }).from(tiktokTranscriptions);
      return total;
    } catch (error) {
      console.error('Error getting TikTok transcription count:', error);
      return 0;
    }
  }

  // Dashboard stats
  async getDashboardStats(): Promise<{
    linkedin: number;
    podcasts: number;
    tweets: number;
    transcriptions: number;
    videos: number;
    tiktokTranscriptions: number;
    tiktokVideos: number;
  }> {
    const [
      linkedinCount,
      podcastCount,
      tweetCount,
      transcriptionCount,
      videoCount,
      tiktokTranscriptionCount,
      tiktokVideoCount
    ] = await Promise.all([
      this.getLinkedinCount(),
      this.getPodcastCount(),
      this.getTweetCount(),
      this.getYoutubeTranscriptionCount(),
      this.getYoutubeVideoCount(),
      this.getTiktokTranscriptionCount(),
      this.getTiktokVideoCount()
    ]);

    return {
      linkedin: linkedinCount,
      podcasts: podcastCount,
      tweets: tweetCount,
      transcriptions: transcriptionCount,
      videos: videoCount,
      tiktokTranscriptions: tiktokTranscriptionCount,
      tiktokVideos: tiktokVideoCount
    };
  }

  // Trending terms analysis
  async getTrendingTerms(customExcludedWords?: string[]): Promise<{
    linkedin: Array<{ term: string; count: number; posts: LinkedIn[] }>;
    podcasts: Array<{ term: string; count: number; episodes: PodcastData[] }>;
    tweets: Array<{ term: string; count: number; tweets: Tweet[] }>;
    transcriptions: Array<{ term: string; count: number; transcriptions: YoutubeTranscriptionAlt[] }>;
    tiktokTranscriptions: Array<{ term: string; count: number; tiktokTranscriptions: TiktokTranscription[] }>;
  }> {
    try {
      // Use custom excluded words or default ones
      const defaultExcludedWords = [
        'about', 'this', 'that', 'with', 'like', 'really', 'more', 'have', 'your', 
        'follow', 'just', 'will', 'when', 'what', 'show', 'the', 'and', 'for', 
        'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one', 
        'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'its', 'may', 
        'new', 'now', 'old', 'see', 'two', 'who', 'boy', 'did', 'does', 'let', 
        'put', 'say', 'she', 'too', 'use', 'they', 'from', 'been', 'were', 
        'said', 'each', 'which', 'where', 'some', 'time', 'very', 'than', 
        'only', 'into', 'over', 'think', 'also', 'back', 'after', 'first', 
        'well', 'way', 'even', 'year', 'work', 'such', 'make', 'them', 'these', 
        'many', 'would', 'there', 'could', 'other', 'much', 'want', 'know',
        'lot', 'here', 'because', 'being', 'doing', 'going', 'through', 'around',
        'before', 'while', 'between', 'during', 'without', 'within', 'against',
        'across', 'among', 'down', 'off', 'under', 'above', 'below', 'behind',
        'beyond', 'still', 'yet', 'then', 'since', 'until', 'unless', 'though',
        'although', 'whether', 'either', 'neither', 'both', 'few', 'several',
        'enough', 'quite', 'rather', 'instead', 'however', 'therefore', 'moreover',
        'furthermore', 'nevertheless', 'otherwise', 'meanwhile', 'anywhere',
        'everywhere', 'somewhere', 'nowhere', 'anyone', 'everyone', 'someone',
        'anyone', 'anything', 'everything', 'something', 'nothing'
      ];

      const excludedWords = customExcludedWords && customExcludedWords.length > 0 
        ? [...defaultExcludedWords, ...customExcludedWords.map(w => w.toLowerCase().trim())]
        : defaultExcludedWords;
      
      console.log('Using excluded words for trending analysis:', excludedWords.slice(0, 10), '...and', excludedWords.length - 10, 'more');

      // Helper function to extract meaningful terms from text
      const extractTerms = (text: string): string[] => {
        if (!text || typeof text !== 'string') return [];
        
        // Simple word extraction with custom filters
        const words = text
          .toLowerCase()
          .replace(/https?:\/\/[^\s]+/g, '') // Remove URLs
          .replace(/@\w+/g, '') // Remove Twitter handles (@username)
          .replace(/[^\w\s]/g, ' ') // Keep only alphanumeric and spaces
          .split(/\s+/)
          .filter(word => 
            word.length >= 3 && 
            word.length <= 20 &&
            !word.startsWith('@') && // Extra safety: exclude any remaining @ terms
            !excludedWords.includes(word)
          );
        
        return words;
      };

      // Get smaller datasets to avoid memory issues
      const [linkedinData, podcastsData, tweetsData, transcriptionsData, tiktokTranscriptionsData] = await Promise.all([
        this.getLinkedinPosts({ limit: 100 }),
        this.getPodcastData({ limit: 100 }),
        this.getTweets({ limit: 100 }),
        this.getYoutubeTranscriptions({ limit: 50 }),
        this.getTiktokTranscriptions({ limit: 50 })
      ]);

      // Simple term analysis with memory-efficient approach
      const analyzeTerms = <T>(items: T[], textExtractor: (item: T) => string) => {
        const termMap = new Map<string, { count: number; items: T[] }>();
        
        items.forEach(item => {
          const text = textExtractor(item);
          const terms = extractTerms(text);
          
          terms.forEach(term => {
            if (!termMap.has(term)) {
              termMap.set(term, { count: 0, items: [] });
            }
            const entry = termMap.get(term)!;
            entry.count++;
            if (entry.items.length < 5) { // Limit items per term to save memory
              entry.items.push(item);
            }
          });
        });
        
        return Array.from(termMap.entries())
          .map(([term, data]) => ({ term, count: data.count, items: data.items }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 30); // Top 30 terms
      };

      const linkedinTerms = analyzeTerms(
        linkedinData.data,
        (post) => `${post.text_content || ''} ${post.author_name || ''}`
      );

      const podcastTerms = analyzeTerms(
        podcastsData.data,
        (episode) => `${episode.episode_title || ''} ${episode.feed_title || ''}`
      );

      const tweetTerms = analyzeTerms(
        tweetsData.data,
        (tweet) => `${tweet.full_text || ''} ${tweet.author_name || ''}`
      );

      const transcriptionTerms = analyzeTerms(
        transcriptionsData.data,
        (transcription) => transcription.transcription || ''
      );

      const tiktokTranscriptionTerms = analyzeTerms(
        tiktokTranscriptionsData.data,
        (transcription) => `${transcription.title || ''} ${transcription.description || ''} ${transcription.transcription || ''}`
      );

      return {
        linkedin: linkedinTerms.map(t => ({ term: t.term, count: t.count, posts: t.items })),
        podcasts: podcastTerms.map(t => ({ term: t.term, count: t.count, episodes: t.items })),
        tweets: tweetTerms.map(t => ({ term: t.term, count: t.count, tweets: t.items })),
        transcriptions: transcriptionTerms.map(t => ({ term: t.term, count: t.count, transcriptions: t.items })),
        tiktokTranscriptions: tiktokTranscriptionTerms.map(t => ({ term: t.term, count: t.count, tiktokTranscriptions: t.items }))
      };
    } catch (error) {
      console.error('Error analyzing trending terms:', error);
      return {
        linkedin: [],
        podcasts: [],
        tweets: [],
        transcriptions: [],
        tiktokTranscriptions: []
      };
    }
  }

  // Global search - Ask MyBot only searches youtube_transcriptions_alt table
  async globalSearch(query: string): Promise<{
    linkedin: LinkedIn[];
    podcasts: PodcastData[];
    tweets: Tweet[];
    transcriptions: YoutubeTranscriptionAlt[];
    videos: YoutubeVideo[];
    tiktokTranscriptions: TiktokTranscription[];
  }> {
    // Split the query into individual terms and clean them - filter out very short terms
    const searchTerms = query.split(/[\s,]+/).map(term => term.trim()).filter(term => term.length > 2);
    
    if (searchTerms.length === 0) {
      return {
        linkedin: [],
        podcasts: [],
        tweets: [],
        transcriptions: [],
        videos: [],
        tiktokTranscriptions: []
      };
    }
    
    try {
      // Use raw SQL for now to bypass Drizzle ORM issues
      const searchConditions = [];
      const params = [];
      
      // Build search conditions for transcription and summary fields
      for (let i = 0; i < searchTerms.length; i++) {
        const paramIndex = i * 2 + 1;
        searchConditions.push(`transcription ILIKE $${paramIndex} OR summary ILIKE $${paramIndex + 1}`);
        params.push(`%${searchTerms[i]}%`);
        params.push(`%${searchTerms[i]}%`);
      }
      
      const sqlQuery = `
        SELECT videoid, url, transcription, summary, created_time, media_type 
        FROM youtube_transcriptions_alt 
        WHERE ${searchConditions.join(' OR ')}
        ORDER BY created_time DESC 
        LIMIT 50
      `;
      
      const result = await db.execute(sqlQuery, params);
      const transcriptionResults = result.rows.map(row => ({
        videoid: row.videoid as string,
        url: row.url as string,
        transcription: row.transcription as string,
        summary: row.summary as string,
        created_time: row.created_time as Date,
        media_type: row.media_type as string
      }));

      return {
        linkedin: [], // Empty - Ask MyBot only searches transcriptions
        podcasts: [], // Empty - Ask MyBot only searches transcriptions
        tweets: [], // Empty - Ask MyBot only searches transcriptions
        transcriptions: transcriptionResults,
        videos: [], // Empty - Ask MyBot only searches transcriptions
        tiktokTranscriptions: [] // Empty - Ask MyBot only searches transcriptions
      };
    } catch (error) {
      console.error('Error performing global search:', error);
      return {
        linkedin: [],
        podcasts: [],
        tweets: [],
        transcriptions: [],
        videos: [],
        tiktokTranscriptions: []
      };
    }
  }

  // Influencers methods
  async getInfluencers(): Promise<Array<{
    name: string;
    platform: string;
    topic?: string;
    url?: string;
    content_summary?: string;
  }>> {
    try {
      const influencers: Array<{
        name: string;
        platform: string;
        topic?: string;
        url?: string;
        content_summary?: string;
      }> = [];

      // Get unique authors from LinkedIn posts
      const linkedinAuthors = await db
        .select({
          name: linkedin.author_name,
          url: linkedin.author_profile_url,
        })
        .from(linkedin)
        .where(and(
          isNotNull(linkedin.author_name),
          ne(linkedin.author_name, ''),
          ne(linkedin.author_name, '-')
        ))
        .groupBy(linkedin.author_name, linkedin.author_profile_url)
        .limit(50);

      linkedinAuthors.forEach(author => {
        if (author.name) {
          influencers.push({
            name: author.name,
            platform: 'LinkedIn',
            topic: 'Professional Network',
            url: author.url || undefined,
            content_summary: 'LinkedIn professional content and insights'
          });
        }
      });

      // Get unique podcast authors
      const podcastAuthors = await db
        .select({
          name: podcastData.feed_author,
          title: podcastData.feed_title,
          url: podcastData.feed_link,
        })
        .from(podcastData)
        .where(and(
          isNotNull(podcastData.feed_author),
          ne(podcastData.feed_author, ''),
          ne(podcastData.feed_author, '-')
        ))
        .groupBy(podcastData.feed_author, podcastData.feed_title, podcastData.feed_link)
        .limit(50);

      podcastAuthors.forEach(author => {
        if (author.name) {
          influencers.push({
            name: author.name,
            platform: 'Podcast',
            topic: author.title || 'Podcast Content',
            url: author.url || undefined,
            content_summary: `Podcast host and content creator for ${author.title || 'various topics'}`
          });
        }
      });

      // Get unique tweet authors
      const tweetAuthors = await db
        .select({
          name: tweets.author_name,
          username: tweets.author_username,
          url: tweets.url,
        })
        .from(tweets)
        .where(and(
          isNotNull(tweets.author_name),
          ne(tweets.author_name, ''),
          ne(tweets.author_name, '-')
        ))
        .groupBy(tweets.author_name, tweets.author_username, tweets.url)
        .limit(50);

      tweetAuthors.forEach(author => {
        if (author.name) {
          influencers.push({
            name: author.name,
            platform: 'Twitter/X',
            topic: 'Social Media Content',
            url: `https://twitter.com/${author.username}` || undefined,
            content_summary: `Twitter influencer and content creator (@${author.username})`
          });
        }
      });

      // Get influencers from config tables (trusted sources)
      const [linkedinConfigs, podcastConfigs] = await Promise.all([
        db.select().from(linkedinConfig).limit(20),
        db.select().from(podcastsConfig).limit(20)
      ]);

      linkedinConfigs.forEach(config => {
        if (config.name) {
          influencers.push({
            name: config.name,
            platform: 'LinkedIn (Trusted Source)',
            topic: config.topic || 'Professional Content',
            url: config.url || undefined,
            content_summary: `Trusted LinkedIn source focusing on ${config.topic || 'professional topics'}`
          });
        }
      });

      podcastConfigs.forEach(config => {
        if (config.name) {
          influencers.push({
            name: config.name,
            platform: 'Podcast (Trusted Source)',
            topic: config.topic || 'Podcast Content',
            url: config.url || undefined,
            content_summary: `Trusted podcast source covering ${config.topic || 'various topics'}`
          });
        }
      });

      // Remove duplicates by name and return
      const uniqueInfluencers = influencers.filter((influencer, index, self) => 
        index === self.findIndex(i => i.name.toLowerCase() === influencer.name.toLowerCase())
      );

      return uniqueInfluencers;
    } catch (error) {
      console.error('Error getting influencers:', error);
      return [];
    }
  }

  async getInfluencerByName(name: string): Promise<{
    name: string;
    platform: string;
    topic?: string;
    url?: string;
    content_summary?: string;
  } | undefined> {
    try {
      const allInfluencers = await this.getInfluencers();
      return allInfluencers.find(influencer => 
        influencer.name.toLowerCase() === name.toLowerCase()
      );
    } catch (error) {
      console.error('Error getting influencer by name:', error);
      return undefined;
    }
  }

  // News methods
  async saveNews(newsData: InsertNews): Promise<News> {
    try {
      const [result] = await db.insert(news).values(newsData).returning();
      return result;
    } catch (error) {
      console.error('Error saving news:', error);
      throw new Error('Failed to save news data');
    }
  }

  async getNews(options: {
    page?: number;
    limit?: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: News[]; total: number }> {
    try {
      const {
        page = 1,
        limit = 50,
        search = "",
        sortBy = "week_year",
        sortOrder = "desc"
      } = options;
      
      const offset = (page - 1) * limit;
      
      // Build where conditions
      const whereConditions: any[] = [];
      if (search) {
        whereConditions.push(
          or(
            ilike(news.header, `%${search}%`),
            ilike(news.article, `%${search}%`),
            ilike(news.social_media_name, `%${search}%`)
          )
        );
      }

      // Build order by clause
      const orderBy = sortOrder === 'asc' 
        ? asc(news[sortBy as keyof typeof news] || news.week_year)
        : desc(news[sortBy as keyof typeof news] || news.week_year);

      // Get total count
      const [totalResult] = await db
        .select({ count: count() })
        .from(news)
        .where(whereConditions.length > 0 ? and(...whereConditions) : undefined);

      // Get paginated data
      const data = await db
        .select()
        .from(news)
        .where(whereConditions.length > 0 ? and(...whereConditions) : undefined)
        .orderBy(orderBy)
        .limit(limit)
        .offset(offset);

      return {
        data,
        total: totalResult.count
      };
    } catch (error) {
      console.error('Error fetching news:', error);
      throw new Error('Failed to fetch news data');
    }
  }

  async getNewsByWeeks(): Promise<{ [weekYear: string]: News[] }> {
    try {
      // Get all news ordered by week_year
      const allNews = await db
        .select()
        .from(news)
        .orderBy(desc(news.week_year));

      // Group by week_year
      const groupedNews: { [weekYear: string]: News[] } = {};
      for (const newsItem of allNews) {
        const weekYear = newsItem.week_year || 'unknown';
        if (!groupedNews[weekYear]) {
          groupedNews[weekYear] = [];
        }
        groupedNews[weekYear].push(newsItem);
      }

      return groupedNews;
    } catch (error) {
      console.error('Error fetching news by weeks:', error);
      throw new Error('Failed to fetch news data by weeks');
    }
  }

}

export const storage = new DatabaseStorage();