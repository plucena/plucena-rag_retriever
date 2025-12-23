import { pgTable, text, serial, integer, boolean, bigint, timestamp, pgEnum, varchar, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// LinkedIn table (simplified to match imported data structure)
export const linkedin = pgTable("linkedin", {
  post_urn: text("post_urn").notNull().primaryKey(),
  is_repost: boolean("is_repost"),
  post_url: text("post_url"),
  time_since_posted: text("time_since_posted"),
  share_urn: text("share_urn"),
  text_content: text("text_content"),
  num_shares: integer("num_shares"),
  num_likes: integer("num_likes"),
  num_comments: integer("num_comments"),
  num_impressions: integer("num_impressions"),
  can_react: boolean("can_react"),
  can_post_comments: boolean("can_post_comments"),
  can_share: boolean("can_share"),
  allowed_commenters_scope: text("allowed_commenters_scope"),
  commenting_disabled: boolean("commenting_disabled"),
  is_root_share: boolean("is_root_share"),
  share_audience: text("share_audience"),
  posted_at_timestamp_ms: bigint("posted_at_timestamp_ms", { mode: 'number' }),
  posted_at_iso: text("posted_at_iso"),
  posted_at_derived_ts: timestamp("posted_at_derived_ts"),
  author_urn: text("author_urn"),
  author_name: text("author_name"),
  author_profile_id: text("author_profile_id"),
  author_type: text("author_type"),
  author_profile_url: text("author_profile_url"),
  author_profile_picture_url: text("author_profile_picture_url"),
  author_followers_count: integer("author_followers_count"),
  input_url: text("input_url"),
  created_at: timestamp("created_at").defaultNow(),
  updated_at: timestamp("updated_at").defaultNow(),
});

// Podcast data table
export const podcastData = pgTable("podcast_data", {
  episode_guid: text("episode_guid").notNull().primaryKey(),
  feed_title: text("feed_title"),
  feed_description: text("feed_description"),
  feed_link: text("feed_link"),
  feed_author: text("feed_author"),
  feed_summary: text("feed_summary"),
  episode_title: text("episode_title"),
  episode_description: text("episode_description"),
  episode_link: text("episode_link"),
  episode_summary: text("episode_summary"),
});

// Tweets table
export const tweets = pgTable("tweets", {
  id: bigint("id", { mode: 'number' }).notNull().primaryKey(),
  created_at: timestamp("created_at"),
  author_name: text("author_name"),
  author_username: text("author_username"),
  url: text("url"),
  full_text: text("full_text"),
});

// YouTube transcriptions table
export const youtubeTranscriptionsAlt = pgTable("youtube_transcriptions_alt", {
  videoid: text("videoid").notNull().primaryKey(),
  url: text("url"),
  transcription: text("transcription"),
  summary: text("summary"),
  created_time: timestamp("created_time"),
  media_type: text("media_type"),
});

// YouTube videos table
export const youtubeVideos = pgTable("youtube_videos", {
  videoid: text("videoid").notNull().primaryKey(),
  url: text("url"),
  parsed: boolean("parsed").default(false),
  createdat: timestamp("createdat"),
});

// News table for saving trending analysis
export const news = pgTable("news", {
  social_media_name: text("social_media_name"),
  week_year: text("week_year"),
  keywords: json("keywords"),
  article: text("article"),
  header: text("header"),
  sourcelist: json("sourcelist"),
});

// Insert schemas
export const insertLinkedinSchema = createInsertSchema(linkedin).omit({
  created_at: true,
  updated_at: true,
});

export const insertPodcastDataSchema = createInsertSchema(podcastData);

export const insertTweetsSchema = createInsertSchema(tweets).omit({
  created_at: true,
});

export const insertYoutubeTranscriptionsAltSchema = createInsertSchema(youtubeTranscriptionsAlt).omit({
  created_time: true,
});

export const insertYoutubeVideosSchema = createInsertSchema(youtubeVideos).omit({
  createdat: true,
});

export const insertNewsSchema = createInsertSchema(news);

// Types
export type LinkedIn = typeof linkedin.$inferSelect;
export type InsertLinkedIn = z.infer<typeof insertLinkedinSchema>;

export type PodcastData = typeof podcastData.$inferSelect;
export type InsertPodcastData = z.infer<typeof insertPodcastDataSchema>;

export type Tweet = typeof tweets.$inferSelect;
export type InsertTweet = z.infer<typeof insertTweetsSchema>;

export type YoutubeTranscriptionAlt = typeof youtubeTranscriptionsAlt.$inferSelect;
export type InsertYoutubeTranscriptionAlt = z.infer<typeof insertYoutubeTranscriptionsAltSchema>;

export type YoutubeVideo = typeof youtubeVideos.$inferSelect;
export type InsertYoutubeVideo = z.infer<typeof insertYoutubeVideosSchema>;

export type News = typeof news.$inferSelect;
export type InsertNews = z.infer<typeof insertNewsSchema>;



// Users table (keeping for auth if needed)
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

// Datasource configuration tables
export const linkedinConfig = pgTable("linkedin_config", {
  id: serial("id").primaryKey(),
  name: text("name"),
  url: text("url"),
  topic: text("topic"),
  createdat: timestamp("createdat", { withTimezone: true, precision: 6 }).defaultNow(),
});

export const youtubeConfig = pgTable("youtube_config", {
  id: serial("id").primaryKey(),
  search_terms: text("search_terms"),
  topic: text("topic"),
  createdat: timestamp("createdat", { withTimezone: true, precision: 6 }).defaultNow(),
});

export const tweetsConfig = pgTable("tweets_config", {
  id: serial("id").primaryKey(),
  tweeter_url: text("tweeter_url"),
  topic: text("topic"),
  createdat: timestamp("createdat", { withTimezone: true, precision: 6 }).defaultNow(),
});

export const podcastsConfig = pgTable("podcasts_config", {
  id: serial("id").primaryKey(),
  name: text("name"),
  url: text("url"),
  topic: text("topic"),
  createdat: timestamp("createdat", { withTimezone: true, precision: 6 }).defaultNow(),
});

export const tiktokConfig = pgTable("tiktok_config", {
  id: serial("id").primaryKey(),
  search_terms: text("search_terms"),
  topic: text("topic"),
  createdat: timestamp("createdat", { withTimezone: true, precision: 6 }).defaultNow(),
});

export const tiktokVideos = pgTable("tiktok_videos", {
  videoid: text("videoid").notNull().primaryKey(),
  url: text("url"),
  img_url: text("img_url"),
  parsed: boolean("parsed").default(false),
  createdat: timestamp("createdat"),
});

export const tiktokTranscriptions = pgTable("ticktok_transcriptions", {
  videourl: text("videourl").notNull().primaryKey(),
  title: text("title"),
  description: text("description"),
  transcription: text("transcription"),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

// Datasource config schemas
export const insertLinkedinConfigSchema = createInsertSchema(linkedinConfig).pick({
  name: true,
  url: true,
  topic: true,
});

export const insertYoutubeConfigSchema = createInsertSchema(youtubeConfig).pick({
  search_terms: true,
  topic: true,
});

export const insertTweetsConfigSchema = createInsertSchema(tweetsConfig).pick({
  tweeter_url: true,
  topic: true,
});

export const insertPodcastsConfigSchema = createInsertSchema(podcastsConfig).pick({
  name: true,
  url: true,
  topic: true,
});

export const insertTiktokConfigSchema = createInsertSchema(tiktokConfig).pick({
  search_terms: true,
  topic: true,
});

export const insertTiktokVideoSchema = createInsertSchema(tiktokVideos).omit({
  createdat: true,
});

export const insertTiktokTranscriptionSchema = createInsertSchema(tiktokTranscriptions);



export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Datasource config types
export type LinkedinConfig = typeof linkedinConfig.$inferSelect;
export type InsertLinkedinConfig = z.infer<typeof insertLinkedinConfigSchema>;

export type YoutubeConfig = typeof youtubeConfig.$inferSelect;
export type InsertYoutubeConfig = z.infer<typeof insertYoutubeConfigSchema>;

export type TweetsConfig = typeof tweetsConfig.$inferSelect;
export type InsertTweetsConfig = z.infer<typeof insertTweetsConfigSchema>;

export type PodcastsConfig = typeof podcastsConfig.$inferSelect;
export type InsertPodcastsConfig = z.infer<typeof insertPodcastsConfigSchema>;

export type TiktokConfig = typeof tiktokConfig.$inferSelect;
export type InsertTiktokConfig = z.infer<typeof insertTiktokConfigSchema>;

export type TiktokVideo = typeof tiktokVideos.$inferSelect;
export type InsertTiktokVideo = z.infer<typeof insertTiktokVideoSchema>;

export type TiktokTranscription = typeof tiktokTranscriptions.$inferSelect;
export type InsertTiktokTranscription = z.infer<typeof insertTiktokTranscriptionSchema>;
