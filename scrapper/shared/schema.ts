import { pgTable, text, serial, integer, boolean, bigint, timestamp, pgEnum, varchar, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// LinkedIn config table
export const linkedinConfig = pgTable("linkedin_config", {
  name: text("name").primaryKey(),
  url: text("url").notNull(),
  createdAt: timestamp("createdat", { withTimezone: true }).defaultNow(),
  topic: text("topic"),
});

// Tweets config table
export const tweetsConfig = pgTable("tweets_config", {
  tweeterUrl: text("tweeter_url").primaryKey(),
  name: text("name"),
  createdAt: timestamp("createdat", { withTimezone: true }).defaultNow(),
  topic: text("topic"),
});

// TikTok videos table
export const tiktokVideos = pgTable("tiktok_videos", {
  videoId: text("id").primaryKey(),
  platformVideoId: text("video_id"),
  parsed: boolean("parsed").default(false),
  uploadDate: timestamp("upload_date"),
  imgUrl: text("img_url"),
  channelName: varchar("channel_name", { length: 255 }),
});

// TikTok config table
export const tiktokConfig = pgTable("tiktok_config", {
  searchTerms: text("search_terms").primaryKey(),
  name: text("name"),
  createdAt: timestamp("createdat", { withTimezone: true }),
  topic: text("topic"),
});

// TikTok transcriptions table
export const tiktokTranscriptions = pgTable("ticktok_transcriptions", {
  title: text("title"),
  summary: text("summary"),
  transcript: text("transcript"),
  uploadDate: timestamp("upload_date"),
  videoId: text("video_id").primaryKey(),
  mediaType: text("media_type"),
  channelName: varchar("channel_name", { length: 255 }),
});

// Insert and select schemas for TikTok transcriptions
export const insertTiktokTranscriptionSchema = createInsertSchema(tiktokTranscriptions);
export type InsertTiktokTranscription = z.infer<typeof insertTiktokTranscriptionSchema>;
export type TiktokTranscription = typeof tiktokTranscriptions.$inferSelect;

// YouTube videos table
export const youtubeVideos = pgTable("youtube_videos", {
  videoId: text("videoid").primaryKey(),
  url: text("url"), // nullable to match DDL
  parsed: boolean("parsed").default(false),
  createdAt: timestamp("createdat"), // without timezone to match DDL, no defaultNow to allow custom dates
  author: text("author"), // nullable to match DDL
});

// YouTube config table
export const youtubeConfig = pgTable("youtube_config", {
  id: serial("id").primaryKey(),
  searchTerms: text("search_terms"),
  createdAt: timestamp("createdat", { withTimezone: true }).defaultNow(),
  fetchDate: timestamp("fetch_date", { withTimezone: true }),
  topic: text("topic"),
  retrieve: boolean("retrieve").default(false),
  author: text("author"), // nullable to match DDL
});

// YouTube transcriptions table
export const youtubeTranscriptionsAlt = pgTable("youtube_transcriptions_alt", {
  id: serial("id").primaryKey(),
  videoId: varchar("video_id", { length: 255 }),
  title: varchar("title", { length: 500 }),
  transcript: text("transcript"),
  channelName: varchar("channel_name", { length: 255 }),
  uploadDate: timestamp("upload_date"),
  duration: integer("duration"),
  viewCount: bigint("view_count", { mode: 'number' }),
  likeCount: integer("like_count"),
  commentCount: integer("comment_count"),
  summary: text("summary"),
  mediaType: text("media_type"),
});

// Podcast data table
export const podcastData = pgTable("podcast_data", {
  videoid: text("videoid").primaryKey(),
  feedAuthor: text("feed_author"),
  summary: text("summary"),
  title: text("title"),
  url: text("url"),
  transcript: text("transcript"),
  uploadDate: date("upload_date"),
  mediaType: text("media_type"),
  channelName: text("channel_name"),
});

// Podcasts config table
export const podcastsConfig = pgTable("podcasts_config", {
  name: text("name").primaryKey(),
  url: text("url").notNull(),
  createdAt: timestamp("createdat", { withTimezone: true }).defaultNow(),
  topic: text("topic"),
});

// Schedule config table for auto-run jobs
export const scheduleConfig = pgTable("schedule_config", {
  id: serial("id").primaryKey(),
  jobType: text("job_type").notNull(), // 'tweets', 'youtube', 'tiktok', etc.
  weekday: integer("weekday"), // 0-6 for Sunday-Saturday, null for all days
  hour: integer("hour").notNull(), // 0-23
  minute: integer("minute").notNull(), // 0-59
  enabled: boolean("enabled").default(true),
  createdAt: timestamp("createdat", { withTimezone: true }).defaultNow(),
  lastRun: timestamp("last_run", { withTimezone: true }),
});

// Import flows table for tracking import job runs
export const importFlows = pgTable("import_flows", {
  id: text("id").primaryKey(),
  flowType: text("flow_type").notNull(), // 'youtube', 'tiktok', 'tweets', etc.
  status: text("status").notNull(), // 'running', 'completed', 'failed', 'stopped'
  startTime: timestamp("start_time", { withTimezone: true }).notNull(),
  endTime: timestamp("end_time", { withTimezone: true }),
  progressCurrent: integer("progress_current"),
  progressTotal: integer("progress_total"),
  statsProcessed: integer("stats_processed"),
  statsErrors: integer("stats_errors"),
  statsSuccess: integer("stats_success"),
  message: text("message"),
  details: text("details"), // JSON stringified details
});

// Insert schemas
export const insertLinkedinConfigSchema = createInsertSchema(linkedinConfig);
export const insertTweetsConfigSchema = createInsertSchema(tweetsConfig);
export const insertTiktokVideosSchema = createInsertSchema(tiktokVideos);
export const insertTiktokConfigSchema = createInsertSchema(tiktokConfig);
export const insertTiktokTranscriptionsSchema = createInsertSchema(tiktokTranscriptions);
export const insertYoutubeVideosSchema = createInsertSchema(youtubeVideos);
export const insertYoutubeConfigSchema = createInsertSchema(youtubeConfig);
export const insertYoutubeTranscriptionsAltSchema = createInsertSchema(youtubeTranscriptionsAlt);
export const insertPodcastDataSchema = createInsertSchema(podcastData);
export const insertPodcastsConfigSchema = createInsertSchema(podcastsConfig);
export const insertScheduleConfigSchema = createInsertSchema(scheduleConfig).omit({ id: true, createdAt: true, lastRun: true });
export const insertImportFlowSchema = createInsertSchema(importFlows);

// Types
export type LinkedInConfig = typeof linkedinConfig.$inferSelect;
export type InsertLinkedInConfig = z.infer<typeof insertLinkedinConfigSchema>;
export type TweetsConfig = typeof tweetsConfig.$inferSelect;
export type InsertTweetsConfig = z.infer<typeof insertTweetsConfigSchema>;
export type TikTokVideo = typeof tiktokVideos.$inferSelect;
export type InsertTikTokVideo = z.infer<typeof insertTiktokVideosSchema>;
export type TikTokConfig = typeof tiktokConfig.$inferSelect;
export type InsertTikTokConfig = z.infer<typeof insertTiktokConfigSchema>;
export type TikTokTranscription = typeof tiktokTranscriptions.$inferSelect;
export type InsertTikTokTranscription = z.infer<typeof insertTiktokTranscriptionsSchema>;
export type YouTubeVideo = typeof youtubeVideos.$inferSelect;
export type InsertYouTubeVideo = z.infer<typeof insertYoutubeVideosSchema>;
export type YouTubeConfig = typeof youtubeConfig.$inferSelect;
export type InsertYouTubeConfig = z.infer<typeof insertYoutubeConfigSchema>;
export type YouTubeTranscription = typeof youtubeTranscriptionsAlt.$inferSelect;
export type InsertYouTubeTranscription = z.infer<typeof insertYoutubeTranscriptionsAltSchema>;
export type PodcastData = typeof podcastData.$inferSelect;
export type InsertPodcastData = z.infer<typeof insertPodcastDataSchema>;
export type PodcastsConfig = typeof podcastsConfig.$inferSelect;
export type InsertPodcastsConfig = z.infer<typeof insertPodcastsConfigSchema>;
export type ScheduleConfig = typeof scheduleConfig.$inferSelect;
export type InsertScheduleConfig = z.infer<typeof insertScheduleConfigSchema>;
export type ImportFlow = typeof importFlows.$inferSelect;
export type InsertImportFlow = z.infer<typeof insertImportFlowSchema>;

// Legacy user table for compatibility
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
