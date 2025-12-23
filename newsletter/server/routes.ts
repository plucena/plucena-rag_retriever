import type { Express } from "express";
import express from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { datasourceAPI } from "./datasource-api";
import {
  insertLinkedinSchema,
  insertPodcastDataSchema,
  insertTweetsSchema,
  insertYoutubeTranscriptionsAltSchema,
  insertYoutubeVideosSchema,
  insertTiktokTranscriptionSchema,
  insertNewsSchema,
} from "@shared/schema";
import { z } from "zod";
import fs from "fs";
import path from "path";

const paginationSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(50),
  search: z.string().optional().default(""),
  sortBy: z.string().optional(),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
  unparsedOnly: z.coerce.boolean().optional().default(false),
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication first
  setupAuth(app);

  // Define the non-authenticated proxy route with a different path to avoid middleware
  app.post("/proxy/tweets-trending-analysis", async (req, res) => {
    try {
      const { n_topics = 30, max_features = 1000, limit = 8000 } = req.body;

      const response = await fetch(
        "https://tube-trends-percivallucena.replit.app/api/analyze-tweets",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            n_topics,
            max_features,
            limit,
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`External API error: ${response.status} ${errorText}`);
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Error fetching tweets trending analysis:", error);
      res.status(500).json({
        message: "Failed to fetch tweets trending analysis",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.post("/proxy/tweets-trending-analysis-weekly", async (req, res) => {
    try {
      const { n_topics = 50, max_features = 10000, start_week, start_year } = req.body;

      const response = await fetch(
        "https://tube-trends-percivallucena.replit.app/api/analyze-tweets-weekly",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            n_topics,
            max_features,
            start_week,
            start_year,
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`External API error: ${response.status} ${errorText}`);
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Error fetching tweets weekly trending analysis:", error);
      res.status(500).json({
        message: "Failed to fetch tweets weekly trending analysis",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });


  app.post("/proxy/podcasts-trending-analysis", async (req, res) => {
    try {
      const { n_topics = 50, max_features = 10000, limit = 6236 } = req.body;

      const response = await fetch(
        "https://tube-trends-percivallucena.replit.app/api/analyze-podcasts",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            n_topics,
            max_features,
            limit,
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`External API error: ${response.status} ${errorText}`);
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Error fetching podcasts trending analysis:", error);
      res.status(500).json({
        message: "Failed to fetch podcasts trending analysis",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.post("/proxy/podcasts-trending-analysis-weekly", async (req, res) => {
    try {
      const { n_topics = 40, max_features = 10000, start_week, start_year } = req.body;

      const response = await fetch(
        "https://tube-trends-percivallucena.replit.app/api/analyze-podcasts-weekly",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            n_topics,
            max_features,
            start_week,
            start_year,
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`External API error: ${response.status} ${errorText}`);
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Error fetching podcasts weekly trending analysis:", error);
      res.status(500).json({
        message: "Failed to fetch podcasts weekly trending analysis",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.post("/proxy/youtube-trending-analysis-weekly", async (req, res) => {
    try {
      const { n_topics = 40, max_features = 10000, start_week = 34, start_year = 2025 } = req.body;

      const response = await fetch(
        "https://tube-trends-percivallucena.replit.app/api/analyze-youtube-weekly",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            n_topics,
            max_features,
            start_week,
            start_year,
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`External API error: ${response.status} ${errorText}`);
      }

      const data = await response.json();

      // Extract all video IDs from the response to fetch summaries (similar to regular YouTube trending)
      const videoIds: string[] = [];
      if (data.document_assignments && Array.isArray(data.document_assignments)) {
        data.document_assignments.forEach((topic: any) => {
          if (topic.related_videos && Array.isArray(topic.related_videos)) {
            topic.related_videos.forEach((video: any) => {
              if (video.video_id) {
                videoIds.push(video.video_id);
              }
            });
          }
        });
      }

      // Fetch summaries from database for the external video IDs
      let summaryMap: { [videoId: string]: string } = {};

      if (videoIds.length > 0) {
        try {
          console.log("Fetching summaries for weekly external video IDs:", videoIds.slice(0, 5));
          const summaries = await storage.getYoutubeVideoSummaries(videoIds);
          console.log("Database returned", summaries.length, "summaries for weekly external IDs");

          summaryMap = summaries.reduce(
            (acc, item) => {
              acc[item.videoid] = item.summary || "";
              return acc;
            },
            {} as { [videoId: string]: string },
          );
        } catch (error) {
          console.error("Error fetching video summaries for weekly:", error);
        }
      }

      // If no summaries found for external IDs, get all available summaries from database
      if (Object.keys(summaryMap).length === 0) {
        try {
          console.log("No matches for weekly external IDs, fetching all available summaries from database");
          const allSummaries = await storage.getAllVideoSummaries();
          console.log("Database returned", allSummaries.length, "total summaries for weekly fallback");

          summaryMap = allSummaries.reduce(
            (acc, item) => {
              acc[item.videoid] = item.summary || "";
              return acc;
            },
            {} as { [videoId: string]: string },
          );
        } catch (error) {
          console.error("Error fetching all video summaries for weekly:", error);
        }
      }

      // Enrich the response with summaries
      if (data.document_assignments && Array.isArray(data.document_assignments)) {
        data.document_assignments.forEach((topic: any) => {
          if (topic.related_videos && Array.isArray(topic.related_videos)) {
            topic.related_videos.forEach((video: any) => {
              if (video.video_id && summaryMap[video.video_id]) {
                video.summary = summaryMap[video.video_id];
              }
            });
          }
        });
      }

      res.json(data);
    } catch (error) {
      console.error("Error fetching YouTube weekly trending analysis:", error);
      res.status(500).json({
        message: "Failed to fetch YouTube weekly trending analysis",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // Proxy route for TikTok trending analysis
  app.post("/proxy/tiktok-trending-analysis", async (req, res) => {
    try {
      const { n_topics = 30, max_features = 2000, limit = 452 } = req.body;

      const response = await fetch(
        "https://tube-trends-percivallucena.replit.app/api/analyze-tiktok",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            n_topics,
            max_features,
            limit,
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`External API error: ${response.status} ${errorText}`);
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Error fetching TikTok trending analysis:", error);
      res.status(500).json({
        message: "Failed to fetch TikTok trending analysis",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // Proxy route for TikTok weekly trending analysis
  app.post("/proxy/tiktok-trending-analysis-weekly", async (req, res) => {
    try {
      const { n_topics = 40, max_features = 5000, start_week = 35, start_year = 2025 } = req.body;

      const response = await fetch(
        "https://tube-trends-percivallucena.replit.app/api/analyze-tiktok-weekly",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            n_topics,
            max_features,
            start_week,
            start_year,
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`External API error: ${response.status} ${errorText}`);
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Error fetching TikTok weekly trending analysis:", error);
      res.status(500).json({
        message: "Failed to fetch TikTok weekly trending analysis",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // Proxy route for LinkedIn trending analysis
  app.post("/proxy/linkedin-trending-analysis", async (req, res) => {
    try {
      const { n_topics = 30, max_features = 2000, limit = 1185 } = req.body;

      const response = await fetch(
        "https://tube-trends-percivallucena.replit.app/api/analyze-linkedin",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            n_topics,
            max_features,
            limit,
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`External API error: ${response.status} ${errorText}`);
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Error fetching LinkedIn trending analysis:", error);
      res.status(500).json({
        message: "Failed to fetch LinkedIn trending analysis",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // Middleware to protect specific routes that require authentication
  // DISABLED: App is now accessible without login
  function requireAuth(req: any, res: any, next: any) {
    // Skip authentication check - allow all requests
    next();
  }

  // Remove global authentication middleware to allow static resources to load

  // Dashboard stats
  app.get("/api/dashboard/stats", requireAuth, async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  // Trending terms analysis
  app.get("/api/trending-terms", requireAuth, async (req, res) => {
    try {
      const { excludedWords } = req.query;
      let excludedList: string[] = [];

      if (excludedWords && typeof excludedWords === "string") {
        try {
          excludedList = JSON.parse(excludedWords);
        } catch (e) {
          // If parsing fails, treat as comma-separated string
          excludedList = excludedWords
            .split(",")
            .map((w) => w.trim().toLowerCase());
        }
      }

      const trendingTerms = await storage.getTrendingTerms(excludedList);
      res.json(trendingTerms);
    } catch (error) {
      console.error("Error getting trending terms:", error);
      res.status(500).json({ message: "Failed to get trending terms" });
    }
  });

  // Global search
  app.get("/api/search", requireAuth, async (req, res) => {
    try {
      const { query } = req.query;
      if (!query || typeof query !== "string") {
        return res.status(400).json({ message: "Search query is required" });
      }

      const results = await storage.globalSearch(query);
      res.json(results);
    } catch (error) {
      console.error("Error performing global search:", error);
      res.status(500).json({ message: "Failed to perform search" });
    }
  });

  // LinkedIn routes
  app.get("/api/linkedin", requireAuth, async (req, res) => {
    try {
      const options = paginationSchema.parse(req.query);
      const result = await storage.getLinkedinPosts(options);
      res.json(result);
    } catch (error) {
      console.error("Error fetching LinkedIn posts:", error);
      res.status(500).json({ message: "Failed to fetch LinkedIn posts" });
    }
  });

  app.get("/api/linkedin/:postUrn", async (req, res) => {
    try {
      const { postUrn } = req.params;
      const post = await storage.getLinkedinPost(decodeURIComponent(postUrn));

      if (!post) {
        return res.status(404).json({ message: "LinkedIn post not found" });
      }

      res.json(post);
    } catch (error) {
      console.error("Error fetching LinkedIn post:", error);
      res.status(500).json({ message: "Failed to fetch LinkedIn post" });
    }
  });

  app.post("/api/linkedin", async (req, res) => {
    try {
      const validatedData = insertLinkedinSchema.parse(req.body);
      const post = await storage.createLinkedinPost(validatedData);
      res.status(201).json(post);
    } catch (error) {
      console.error("Error creating LinkedIn post:", error);
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create LinkedIn post" });
    }
  });

  app.put("/api/linkedin/:postUrn", async (req, res) => {
    try {
      const { postUrn } = req.params;
      const validatedData = insertLinkedinSchema.partial().parse(req.body);
      const post = await storage.updateLinkedinPost(
        decodeURIComponent(postUrn),
        validatedData,
      );

      if (!post) {
        return res.status(404).json({ message: "LinkedIn post not found" });
      }

      res.json(post);
    } catch (error) {
      console.error("Error updating LinkedIn post:", error);
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update LinkedIn post" });
    }
  });

  app.delete("/api/linkedin/:postUrn", async (req, res) => {
    try {
      const { postUrn } = req.params;
      const success = await storage.deleteLinkedinPost(
        decodeURIComponent(postUrn),
      );

      if (!success) {
        return res.status(404).json({ message: "LinkedIn post not found" });
      }

      res.json({ message: "LinkedIn post deleted successfully" });
    } catch (error) {
      console.error("Error deleting LinkedIn post:", error);
      res.status(500).json({ message: "Failed to delete LinkedIn post" });
    }
  });

  // Podcast routes
  app.get("/api/podcasts", async (req, res) => {
    try {
      const options = paginationSchema.parse(req.query);
      const result = await storage.getPodcastData(options);
      res.json(result);
    } catch (error) {
      console.error("Error fetching podcast data:", error);
      res.status(500).json({ message: "Failed to fetch podcast data" });
    }
  });

  app.get("/api/podcasts/:episodeGuid", async (req, res) => {
    try {
      const { episodeGuid } = req.params;
      const episode = await storage.getPodcastEpisode(
        decodeURIComponent(episodeGuid),
      );

      if (!episode) {
        return res.status(404).json({ message: "Podcast episode not found" });
      }

      res.json(episode);
    } catch (error) {
      console.error("Error fetching podcast episode:", error);
      res.status(500).json({ message: "Failed to fetch podcast episode" });
    }
  });

  app.post("/api/podcasts", async (req, res) => {
    try {
      const validatedData = insertPodcastDataSchema.parse(req.body);
      const episode = await storage.createPodcastEpisode(validatedData);
      res.status(201).json(episode);
    } catch (error) {
      console.error("Error creating podcast episode:", error);
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create podcast episode" });
    }
  });

  app.put("/api/podcasts/:episodeGuid", async (req, res) => {
    try {
      const { episodeGuid } = req.params;
      const validatedData = insertPodcastDataSchema.partial().parse(req.body);
      const episode = await storage.updatePodcastEpisode(
        decodeURIComponent(episodeGuid),
        validatedData,
      );

      if (!episode) {
        return res.status(404).json({ message: "Podcast episode not found" });
      }

      res.json(episode);
    } catch (error) {
      console.error("Error updating podcast episode:", error);
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update podcast episode" });
    }
  });

  app.delete("/api/podcasts/:episodeGuid", async (req, res) => {
    try {
      const { episodeGuid } = req.params;
      const success = await storage.deletePodcastEpisode(
        decodeURIComponent(episodeGuid),
      );

      if (!success) {
        return res.status(404).json({ message: "Podcast episode not found" });
      }

      res.json({ message: "Podcast episode deleted successfully" });
    } catch (error) {
      console.error("Error deleting podcast episode:", error);
      res.status(500).json({ message: "Failed to delete podcast episode" });
    }
  });

  // New endpoint to get episode summary by matching episode title
  app.post("/api/podcasts/find-summary", async (req, res) => {
    try {
      const requestSchema = z.object({
        episode_title: z.string().min(1),
        episode_id: z.string().optional(),
      });

      const { episode_title, episode_id } = requestSchema.parse(req.body);

      // Import postgres using ES6 import
      const { default: postgres } = await import("postgres");
      const directClient = postgres(
        "postgresql://neondb_owner:npg_adEVu6O3sIoG@ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech:5432/neondb?sslmode=require",
        {
          ssl: "require",
        },
      );

      let episode = null;

      try {
        // Try to find episode by title match
        const results = await directClient`
          SELECT episode_guid, feed_title, feed_author, episode_title, episode_description, episode_link, episode_summary
          FROM podcast_data 
          WHERE episode_title ILIKE ${"%" + episode_title + "%"}
          LIMIT 1
        `;

        if (results.length > 0) {
          episode = results[0];
        }

        await directClient.end();
      } catch (dbError) {
        await directClient.end();
        throw dbError;
      }

      if (episode) {
        res.json(episode);
      } else {
        res.status(404).json({ message: "Episode summary not found" });
      }
    } catch (error) {
      console.error("Error finding episode summary:", error);
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to find episode summary" });
    }
  });

  // New endpoint to get LinkedIn post content by matching post title
  app.post("/api/linkedin/find-content", async (req, res) => {
    try {
      const requestSchema = z.object({
        post_title: z.string().min(1),
        post_id: z.string().optional(),
      });

      const { post_title, post_id } = requestSchema.parse(req.body);

      // Import postgres using ES6 import
      const { default: postgres } = await import("postgres");
      const directClient = postgres(
        "postgresql://neondb_owner:npg_adEVu6O3sIoG@ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech:5432/neondb?sslmode=require",
        {
          ssl: "require",
        },
      );

      let post = null;

      try {
        // Try to find post by content match
        const results = await directClient`
          SELECT post_urn, author_name, author_profile_url, text_content, post_url, posted_at_iso, num_likes, num_comments, num_shares
          FROM linkedin 
          WHERE text_content ILIKE ${"%" + post_title + "%"}
          AND text_content IS NOT NULL 
          AND text_content != ''
          AND text_content != '-'
          LIMIT 1
        `;

        if (results.length > 0) {
          post = results[0];
        }

        await directClient.end();
      } catch (dbError) {
        await directClient.end();
        throw dbError;
      }

      if (post) {
        res.json(post);
      } else {
        res.status(404).json({ message: "LinkedIn post content not found" });
      }
    } catch (error) {
      console.error("Error finding LinkedIn post content:", error);
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to find LinkedIn post content" });
    }
  });

  // Direct endpoint to fetch podcast episodes from Neon database
  app.post("/api/podcasts/batch", async (req, res) => {
    try {
      const requestSchema = z.object({
        episode_ids: z.array(z.string()).min(1).max(100).optional(),
        keywords: z.array(z.string()).optional(),
      });

      const { episode_ids, keywords } = requestSchema.parse(req.body);

      // Import postgres using ES6 import
      const { default: postgres } = await import("postgres");
      const directClient = postgres(
        "postgresql://neondb_owner:npg_adEVu6O3sIoG@ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech:5432/neondb?sslmode=require",
        {
          ssl: "require",
        },
      );

      let episodes: any[] = [];

      try {
        if (keywords && keywords.length > 0) {
          // Search by keywords in episode titles and summaries
          const searchTerm = keywords.join(" ");
          episodes = await directClient`
            SELECT episode_guid, feed_title, feed_author, episode_title, episode_description, episode_link, episode_summary
            FROM podcast_data 
            WHERE episode_title ILIKE ${"%" + searchTerm + "%"} 
               OR episode_summary ILIKE ${"%" + searchTerm + "%"}
               OR episode_description ILIKE ${"%" + searchTerm + "%"}
            LIMIT 20
          `;
        } else if (episode_ids && episode_ids.length > 0) {
          // Try to fetch by exact IDs first
          episodes = await directClient`
            SELECT episode_guid, feed_title, feed_author, episode_title, episode_description, episode_link, episode_summary
            FROM podcast_data 
            WHERE episode_guid = ANY(${episode_ids})
          `;
        }

        await directClient.end();
      } catch (dbError) {
        await directClient.end();
        throw dbError;
      }

      res.json({ episodes: episodes as any[] });
    } catch (error) {
      console.error(
        "Error fetching podcast episodes from Neon database:",
        error,
      );
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to fetch podcast episodes" });
    }
  });

  // Tweet routes
  app.get("/api/tweets", async (req, res) => {
    try {
      const options = paginationSchema.parse(req.query);
      const result = await storage.getTweets(options);
      res.json(result);
    } catch (error) {
      console.error("Error fetching tweets:", error);
      res.status(500).json({ message: "Failed to fetch tweets" });
    }
  });

  app.get("/api/tweets/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid tweet ID" });
      }

      const tweet = await storage.getTweet(id);

      if (!tweet) {
        return res.status(404).json({ message: "Tweet not found" });
      }

      res.json(tweet);
    } catch (error) {
      console.error("Error fetching tweet:", error);
      res.status(500).json({ message: "Failed to fetch tweet" });
    }
  });

  app.post("/api/tweets", async (req, res) => {
    try {
      const validatedData = insertTweetsSchema.parse(req.body);
      const tweet = await storage.createTweet(validatedData);
      res.status(201).json(tweet);
    } catch (error) {
      console.error("Error creating tweet:", error);
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create tweet" });
    }
  });

  app.put("/api/tweets/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid tweet ID" });
      }

      const validatedData = insertTweetsSchema.partial().parse(req.body);
      const tweet = await storage.updateTweet(id, validatedData);

      if (!tweet) {
        return res.status(404).json({ message: "Tweet not found" });
      }

      res.json(tweet);
    } catch (error) {
      console.error("Error updating tweet:", error);
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update tweet" });
    }
  });

  app.delete("/api/tweets/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid tweet ID" });
      }

      const success = await storage.deleteTweet(id);

      if (!success) {
        return res.status(404).json({ message: "Tweet not found" });
      }

      res.json({ message: "Tweet deleted successfully" });
    } catch (error) {
      console.error("Error deleting tweet:", error);
      res.status(500).json({ message: "Failed to delete tweet" });
    }
  });

  // YouTube transcription routes
  app.get("/api/youtube-transcriptions", async (req, res) => {
    try {
      const options = paginationSchema.parse(req.query);
      const result = await storage.getYoutubeTranscriptions(options);
      res.json(result);
    } catch (error) {
      console.error("Error fetching YouTube transcriptions:", error);
      res
        .status(500)
        .json({ message: "Failed to fetch YouTube transcriptions" });
    }
  });

  app.get("/api/youtube-transcriptions/:videoid", async (req, res) => {
    try {
      const { videoid } = req.params;
      const transcription = await storage.getYoutubeTranscription(
        decodeURIComponent(videoid),
      );

      if (!transcription) {
        return res
          .status(404)
          .json({ message: "YouTube transcription not found" });
      }

      res.json(transcription);
    } catch (error) {
      console.error("Error fetching YouTube transcription:", error);
      res
        .status(500)
        .json({ message: "Failed to fetch YouTube transcription" });
    }
  });

  app.post("/api/youtube-transcriptions", async (req, res) => {
    try {
      const validatedData = insertYoutubeTranscriptionsAltSchema.parse(
        req.body,
      );
      const transcription =
        await storage.createYoutubeTranscription(validatedData);
      res.status(201).json(transcription);
    } catch (error) {
      console.error("Error creating YouTube transcription:", error);
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res
        .status(500)
        .json({ message: "Failed to create YouTube transcription" });
    }
  });

  app.put("/api/youtube-transcriptions/:videoid", async (req, res) => {
    try {
      const { videoid } = req.params;
      const validatedData = insertYoutubeTranscriptionsAltSchema
        .partial()
        .parse(req.body);
      const transcription = await storage.updateYoutubeTranscription(
        decodeURIComponent(videoid),
        validatedData,
      );

      if (!transcription) {
        return res
          .status(404)
          .json({ message: "YouTube transcription not found" });
      }

      res.json(transcription);
    } catch (error) {
      console.error("Error updating YouTube transcription:", error);
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res
        .status(500)
        .json({ message: "Failed to update YouTube transcription" });
    }
  });

  app.delete("/api/youtube-transcriptions/:videoid", async (req, res) => {
    try {
      const { videoid } = req.params;
      const success = await storage.deleteYoutubeTranscription(
        decodeURIComponent(videoid),
      );

      if (!success) {
        return res
          .status(404)
          .json({ message: "YouTube transcription not found" });
      }

      res.json({ message: "YouTube transcription deleted successfully" });
    } catch (error) {
      console.error("Error deleting YouTube transcription:", error);
      res
        .status(500)
        .json({ message: "Failed to delete YouTube transcription" });
    }
  });

  // Get media types for multiple video IDs
  app.post("/api/youtube-transcriptions/media-types", async (req, res) => {
    try {
      const { videoIds } = req.body;
      if (!Array.isArray(videoIds)) {
        return res.status(400).json({ message: "videoIds must be an array" });
      }

      const mediaTypes: Record<string, string> = {};
      
      for (const videoId of videoIds) {
        if (videoId) {
          try {
            const transcription = await storage.getYoutubeTranscription(videoId);
            if (transcription && transcription.media_type) {
              mediaTypes[videoId] = transcription.media_type;
            }
          } catch (error) {
            console.error(`Error fetching media type for ${videoId}:`, error);
            // Continue with other video IDs
          }
        }
      }

      res.json(mediaTypes);
    } catch (error) {
      console.error("Error fetching media types:", error);
      res.status(500).json({ message: "Failed to fetch media types" });
    }
  });


  // YouTube video routes
  app.get("/api/youtube-videos", async (req, res) => {
    try {
      const options = paginationSchema.parse(req.query);
      const result = await storage.getYoutubeVideos(options);
      res.json(result);
    } catch (error) {
      console.error("Error fetching YouTube videos:", error);
      res.status(500).json({ message: "Failed to fetch YouTube videos" });
    }
  });

  // YouTube queue route (unparsed videos only)
  app.get("/api/youtube-queue", async (req, res) => {
    try {
      const options = paginationSchema.parse(req.query);
      console.log("YouTube queue options:", { ...options, unparsedOnly: true });
      const result = await storage.getYoutubeVideos({
        ...options,
        unparsedOnly: true,
      });
      console.log(
        "YouTube queue result count:",
        result.data.length,
        "first few items:",
        result.data
          .slice(0, 3)
          .map((item) => ({ videoid: item.videoid, parsed: item.parsed })),
      );
      res.json(result);
    } catch (error) {
      console.error("Error fetching YouTube queue:", error);
      res.status(500).json({ message: "Failed to fetch YouTube queue" });
    }
  });

  // TikTok queue routes
  app.get("/api/tiktok-queue", requireAuth, async (req, res) => {
    try {
      const options = paginationSchema.parse(req.query);
      console.log("TikTok queue options:", options);
      const result = await storage.getTiktokVideos(options);
      console.log(
        "TikTok queue result count:",
        result.data.length,
        "first few items:",
        result.data
          .slice(0, 3)
          .map((item) => ({ videoid: item.videoid, parsed: item.parsed })),
      );
      res.json(result);
    } catch (error) {
      console.error("Error fetching TikTok queue:", error);
      res.status(500).json({ message: "Failed to fetch TikTok queue" });
    }
  });

  app.post("/api/tiktok-queue", requireAuth, async (req, res) => {
    try {
      const video = await storage.createTiktokVideo(req.body);
      res.status(201).json(video);
    } catch (error) {
      console.error("Error creating TikTok video:", error);
      res.status(500).json({ message: "Failed to create TikTok video" });
    }
  });

  app.patch("/api/tiktok-queue/:videoid", requireAuth, async (req, res) => {
    try {
      const { videoid } = req.params;
      const video = await storage.updateTiktokVideo(videoid, req.body);
      if (!video) {
        return res.status(404).json({ message: "TikTok video not found" });
      }
      res.json(video);
    } catch (error) {
      console.error("Error updating TikTok video:", error);
      res.status(500).json({ message: "Failed to update TikTok video" });
    }
  });

  app.delete("/api/tiktok-queue/:videoid", requireAuth, async (req, res) => {
    try {
      const { videoid } = req.params;
      const success = await storage.deleteTiktokVideo(videoid);
      if (!success) {
        return res.status(404).json({ message: "TikTok video not found" });
      }
      res.json({ message: "TikTok video deleted successfully" });
    } catch (error) {
      console.error("Error deleting TikTok video:", error);
      res.status(500).json({ message: "Failed to delete TikTok video" });
    }
  });

  // TikTok transcription routes
  app.get("/api/tiktok-transcriptions", async (req, res) => {
    try {
      const options = paginationSchema.parse(req.query);
      const result = await storage.getTiktokTranscriptions(options);
      res.json(result);
    } catch (error) {
      console.error("Error fetching TikTok transcriptions:", error);
      res
        .status(500)
        .json({ message: "Failed to fetch TikTok transcriptions" });
    }
  });

  app.get("/api/tiktok-transcriptions/:videourl", async (req, res) => {
    try {
      const videourl = decodeURIComponent(req.params.videourl);
      const transcription = await storage.getTiktokTranscription(videourl);

      if (!transcription) {
        return res
          .status(404)
          .json({ message: "TikTok transcription not found" });
      }

      res.json(transcription);
    } catch (error) {
      console.error("Error fetching TikTok transcription:", error);
      res.status(500).json({ message: "Failed to fetch TikTok transcription" });
    }
  });

  app.post("/api/tiktok-transcriptions", requireAuth, async (req, res) => {
    try {
      const validatedData = insertTiktokTranscriptionSchema.parse(req.body);
      const transcription =
        await storage.createTiktokTranscription(validatedData);
      res.status(201).json(transcription);
    } catch (error) {
      console.error("Error creating TikTok transcription:", error);
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res
        .status(500)
        .json({ message: "Failed to create TikTok transcription" });
    }
  });

  app.put(
    "/api/tiktok-transcriptions/:videourl",
    requireAuth,
    async (req, res) => {
      try {
        const videourl = decodeURIComponent(req.params.videourl);
        const validatedData = insertTiktokTranscriptionSchema
          .partial()
          .parse(req.body);
        const transcription = await storage.updateTiktokTranscription(
          videourl,
          validatedData,
        );

        if (!transcription) {
          return res
            .status(404)
            .json({ message: "TikTok transcription not found" });
        }

        res.json(transcription);
      } catch (error) {
        console.error("Error updating TikTok transcription:", error);
        if (error instanceof z.ZodError) {
          return res
            .status(400)
            .json({ message: "Validation error", errors: error.errors });
        }
        res
          .status(500)
          .json({ message: "Failed to update TikTok transcription" });
      }
    },
  );

  app.delete(
    "/api/tiktok-transcriptions/:videourl",
    requireAuth,
    async (req, res) => {
      try {
        const videourl = decodeURIComponent(req.params.videourl);
        const success = await storage.deleteTiktokTranscription(videourl);

        if (!success) {
          return res
            .status(404)
            .json({ message: "TikTok transcription not found" });
        }

        res.json({ message: "TikTok transcription deleted successfully" });
      } catch (error) {
        console.error("Error deleting TikTok transcription:", error);
        res
          .status(500)
          .json({ message: "Failed to delete TikTok transcription" });
      }
    },
  );

  app.delete("/api/youtube-queue/:videoid", async (req, res) => {
    try {
      const { videoid } = req.params;
      const success = await storage.deleteYoutubeVideo(
        decodeURIComponent(videoid),
      );

      if (!success) {
        return res.status(404).json({ message: "YouTube video not found" });
      }

      res.json({ message: "YouTube video deleted successfully" });
    } catch (error) {
      console.error("Error deleting YouTube video:", error);
      res.status(500).json({ message: "Failed to delete YouTube video" });
    }
  });

  app.get("/api/youtube-videos/:videoid", async (req, res) => {
    try {
      const { videoid } = req.params;
      const video = await storage.getYoutubeVideo(decodeURIComponent(videoid));

      if (!video) {
        return res.status(404).json({ message: "YouTube video not found" });
      }

      res.json(video);
    } catch (error) {
      console.error("Error fetching YouTube video:", error);
      res.status(500).json({ message: "Failed to fetch YouTube video" });
    }
  });

  app.post("/api/youtube-videos", async (req, res) => {
    try {
      const validatedData = insertYoutubeVideosSchema.parse(req.body);
      const video = await storage.createYoutubeVideo(validatedData);
      res.status(201).json(video);
    } catch (error) {
      console.error("Error creating YouTube video:", error);
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create YouTube video" });
    }
  });

  app.put("/api/youtube-videos/:videoid", async (req, res) => {
    try {
      const { videoid } = req.params;
      const validatedData = insertYoutubeVideosSchema.partial().parse(req.body);
      const video = await storage.updateYoutubeVideo(
        decodeURIComponent(videoid),
        validatedData,
      );

      if (!video) {
        return res.status(404).json({ message: "YouTube video not found" });
      }

      res.json(video);
    } catch (error) {
      console.error("Error updating YouTube video:", error);
      if (error instanceof z.ZodError) {
        return res
          .status(400)
          .json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update YouTube video" });
    }
  });

  app.delete("/api/youtube-videos/:videoid", async (req, res) => {
    try {
      const { videoid } = req.params;
      const success = await storage.deleteYoutubeVideo(
        decodeURIComponent(videoid),
      );

      if (!success) {
        return res.status(404).json({ message: "YouTube video not found" });
      }

      res.json({ message: "YouTube video deleted successfully" });
    } catch (error) {
      console.error("Error deleting YouTube video:", error);
      res.status(500).json({ message: "Failed to delete YouTube video" });
    }
  });

  // Export functionality
  app.get("/api/export/:table", async (req, res) => {
    try {
      const { table } = req.params;
      const { format = "json" } = req.query;

      let data;
      let filename;

      switch (table) {
        case "linkedin":
          data = await storage.getLinkedinPosts({ page: 1, limit: 10000 });
          filename = `linkedin_posts_${new Date().toISOString().split("T")[0]}`;
          break;
        case "podcasts":
          data = await storage.getPodcastData({ page: 1, limit: 10000 });
          filename = `podcast_data_${new Date().toISOString().split("T")[0]}`;
          break;
        case "tweets":
          data = await storage.getTweets({ page: 1, limit: 10000 });
          filename = `tweets_${new Date().toISOString().split("T")[0]}`;
          break;
        case "youtube-transcriptions":
          data = await storage.getYoutubeTranscriptions({
            page: 1,
            limit: 10000,
          });
          filename = `youtube_transcriptions_${new Date().toISOString().split("T")[0]}`;
          break;
        case "youtube-videos":
          data = await storage.getYoutubeVideos({ page: 1, limit: 10000 });
          filename = `youtube_videos_${new Date().toISOString().split("T")[0]}`;
          break;
        default:
          return res.status(400).json({ message: "Invalid table name" });
      }

      if (format === "csv") {
        // Convert to CSV
        const csvHeader = Object.keys(data.data[0] || {}).join(",");
        const csvRows = data.data.map((row) =>
          Object.values(row)
            .map((value) =>
              typeof value === "string"
                ? `"${value.replace(/"/g, '""')}"`
                : value,
            )
            .join(","),
        );
        const csvContent = [csvHeader, ...csvRows].join("\n");

        res.setHeader("Content-Type", "text/csv");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${filename}.csv"`,
        );
        res.send(csvContent);
      } else {
        res.setHeader("Content-Type", "application/json");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${filename}.json"`,
        );
        res.json(data);
      }
    } catch (error) {
      console.error("Error exporting data:", error);
      res.status(500).json({ message: "Failed to export data" });
    }
  });

  // Datasource Configuration Routes

  // LinkedIn Config routes
  app.get("/api/config/linkedin", requireAuth, async (req, res) => {
    try {
      const configs = await datasourceAPI.getLinkedinConfigs();
      res.json(configs);
    } catch (error) {
      console.error("Error fetching LinkedIn configs:", error);
      res
        .status(500)
        .json({ message: "Failed to fetch LinkedIn configurations" });
    }
  });

  app.post("/api/config/linkedin", requireAuth, async (req, res) => {
    try {
      const { name, url, topic } = req.body;
      if (!name || !url) {
        return res.status(400).json({ message: "Name and URL are required" });
      }
      const config = await datasourceAPI.createLinkedinConfig({
        name,
        url,
        topic,
      });
      res.status(201).json(config);
    } catch (error) {
      console.error("Error creating LinkedIn config:", error);
      res
        .status(500)
        .json({ message: "Failed to create LinkedIn configuration" });
    }
  });

  app.delete("/api/config/linkedin/:name", requireAuth, async (req, res) => {
    try {
      const name = decodeURIComponent(req.params.name);
      if (!name) {
        return res.status(400).json({ message: "Invalid config name" });
      }
      await datasourceAPI.deleteLinkedinConfig(name);
      res.json({ message: "LinkedIn configuration deleted successfully" });
    } catch (error) {
      console.error("Error deleting LinkedIn config:", error);
      res
        .status(500)
        .json({ message: "Failed to delete LinkedIn configuration" });
    }
  });

  // YouTube Config routes
  app.get("/api/config/youtube", requireAuth, async (req, res) => {
    try {
      const configs = await datasourceAPI.getYoutubeConfigs();
      res.json(configs);
    } catch (error) {
      console.error("Error fetching YouTube configs:", error);
      res
        .status(500)
        .json({ message: "Failed to fetch YouTube configurations" });
    }
  });

  app.post("/api/config/youtube", requireAuth, async (req, res) => {
    try {
      const { search_terms, topic } = req.body;
      if (!search_terms) {
        return res.status(400).json({ message: "Search terms are required" });
      }
      const config = await datasourceAPI.createYoutubeConfig({
        search_terms,
        topic,
      });
      res.status(201).json(config);
    } catch (error) {
      console.error("Error creating YouTube config:", error);
      res
        .status(500)
        .json({ message: "Failed to create YouTube configuration" });
    }
  });

  app.delete(
    "/api/config/youtube/:search_terms",
    requireAuth,
    async (req, res) => {
      try {
        const search_terms = decodeURIComponent(req.params.search_terms);
        if (!search_terms) {
          return res.status(400).json({ message: "Invalid search terms" });
        }
        await datasourceAPI.deleteYoutubeConfig(search_terms);
        res.json({ message: "YouTube configuration deleted successfully" });
      } catch (error) {
        console.error("Error deleting YouTube config:", error);
        res
          .status(500)
          .json({ message: "Failed to delete YouTube configuration" });
      }
    },
  );

  // Tweets Config routes
  app.get("/api/config/tweets", requireAuth, async (req, res) => {
    try {
      const configs = await datasourceAPI.getTweetsConfigs();
      res.json(configs);
    } catch (error) {
      console.error("Error fetching Tweets configs:", error);
      res
        .status(500)
        .json({ message: "Failed to fetch Twitter configurations" });
    }
  });

  app.post("/api/config/tweets", requireAuth, async (req, res) => {
    try {
      const { tweeter_url, topic } = req.body;
      if (!tweeter_url) {
        return res.status(400).json({ message: "Twitter URL is required" });
      }
      const config = await datasourceAPI.createTweetsConfig({
        tweeter_url,
        topic,
      });
      res.status(201).json(config);
    } catch (error) {
      console.error("Error creating Tweets config:", error);
      res
        .status(500)
        .json({ message: "Failed to create Twitter configuration" });
    }
  });

  app.delete(
    "/api/config/tweets/:tweeter_url",
    requireAuth,
    async (req, res) => {
      try {
        const tweeter_url = decodeURIComponent(req.params.tweeter_url);
        if (!tweeter_url) {
          return res.status(400).json({ message: "Invalid tweeter URL" });
        }
        await datasourceAPI.deleteTweetsConfig(tweeter_url);
        res.json({ message: "Twitter configuration deleted successfully" });
      } catch (error) {
        console.error("Error deleting Tweets config:", error);
        res
          .status(500)
          .json({ message: "Failed to delete Twitter configuration" });
      }
    },
  );

  // Podcasts Config routes
  app.get("/api/config/podcasts", requireAuth, async (req, res) => {
    try {
      const configs = await datasourceAPI.getPodcastsConfigs();
      res.json(configs);
    } catch (error) {
      console.error("Error fetching Podcasts configs:", error);
      res
        .status(500)
        .json({ message: "Failed to fetch Podcast configurations" });
    }
  });

  app.post("/api/config/podcasts", requireAuth, async (req, res) => {
    try {
      const { name, url, topic } = req.body;
      if (!name || !url) {
        return res.status(400).json({ message: "Name and URL are required" });
      }
      const config = await datasourceAPI.createPodcastsConfig({
        name,
        url,
        topic,
      });
      res.status(201).json(config);
    } catch (error) {
      console.error("Error creating Podcasts config:", error);
      res
        .status(500)
        .json({ message: "Failed to create Podcast configuration" });
    }
  });

  app.delete("/api/config/podcasts/:name", requireAuth, async (req, res) => {
    try {
      const name = decodeURIComponent(req.params.name);
      if (!name) {
        return res.status(400).json({ message: "Invalid config name" });
      }
      await datasourceAPI.deletePodcastsConfig(name);
      res.json({ message: "Podcast configuration deleted successfully" });
    } catch (error) {
      console.error("Error deleting Podcasts config:", error);
      res
        .status(500)
        .json({ message: "Failed to delete Podcast configuration" });
    }
  });

  // TikTok Config routes
  app.get("/api/config/tiktok", requireAuth, async (req, res) => {
    try {
      const configs = await datasourceAPI.getTiktokConfigs();
      res.json(configs);
    } catch (error) {
      console.error("Error fetching TikTok configs:", error);
      res
        .status(500)
        .json({ message: "Failed to fetch TikTok configurations" });
    }
  });

  app.post("/api/config/tiktok", requireAuth, async (req, res) => {
    try {
      const { search_terms, topic } = req.body;
      if (!search_terms) {
        return res.status(400).json({ message: "Search terms are required" });
      }
      const config = await datasourceAPI.createTiktokConfig({
        search_terms,
        topic,
      });
      res.status(201).json(config);
    } catch (error) {
      console.error("Error creating TikTok config:", error);
      res
        .status(500)
        .json({ message: "Failed to create TikTok configuration" });
    }
  });

  app.delete(
    "/api/config/tiktok/:search_terms",
    requireAuth,
    async (req, res) => {
      try {
        const search_terms = decodeURIComponent(req.params.search_terms);
        if (!search_terms) {
          return res.status(400).json({ message: "Invalid search terms" });
        }
        await datasourceAPI.deleteTiktokConfig(search_terms);
        res.json({ message: "TikTok configuration deleted successfully" });
      } catch (error) {
        console.error("Error deleting TikTok config:", error);
        res
          .status(500)
          .json({ message: "Failed to delete TikTok configuration" });
      }
    },
  );

  // Crypto trending data route
  app.get("/api/crypto-trending", async (req, res) => {
    try {
      const response = await fetch(
        "https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/latest?" +
          new URLSearchParams({
            start: "1",
            limit: "100",
            convert: "USD",
            sort: "percent_change_24h",
            sort_dir: "desc",
          }),
        {
          headers: {
            "X-CMC_PRO_API_KEY": process.env.CMC_PRO_API_KEY!,
            Accept: "application/json",
          },
        },
      );

      if (!response.ok) {
        throw new Error(`CoinMarketCap API error: ${response.status}`);
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Error fetching crypto trending data:", error);
      res.status(500).json({ message: "Failed to fetch cryptocurrency data" });
    }
  });

  // AI ask route for search results analysis
  app.post("/api/ask", requireAuth, async (req, res) => {
    try {
      const { GoogleGenerativeAI } = await import("@google/generative-ai");
      const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY || "");

      const model = genAI.getGenerativeModel({
        model: "gemini-2.5-flash",
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 4096,
        },
      });

      const { message, context, mode = "research" } = req.body;

      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }

      // Build context-aware prompt
      let prompt = `You are an AI research assistant analyzing search results from a multi-platform content database. `;

      if (context) {
        let contextData;
        try {
          contextData =
            typeof context === "string" ? JSON.parse(context) : context;
        } catch (e) {
          contextData = context;
        }

        prompt += `Here is the search data context:\n\n`;

        if (contextData.searchTerm) {
          prompt += `Search Term: "${contextData.searchTerm}"\n\n`;
        }

        if (contextData.linkedin && contextData.linkedin.length > 0) {
          prompt += `LinkedIn Posts (${contextData.linkedin.length} results):\n`;
          contextData.linkedin.forEach((post: any, i: number) => {
            prompt += `${i + 1}. Author: ${post.author} (${post.company})\n`;
            prompt += `   Text: ${post.text}\n`;
            prompt += `   Engagement: ${post.engagement.likes} likes, ${post.engagement.comments} comments\n\n`;
          });
        }

        if (contextData.podcasts && contextData.podcasts.length > 0) {
          prompt += `Podcast Episodes (${contextData.podcasts.length} results):\n`;
          contextData.podcasts.forEach((episode: any, i: number) => {
            prompt += `${i + 1}. Show: ${episode.show}\n`;
            prompt += `   Title: ${episode.title}\n`;
            prompt += `   Summary: ${episode.summary}\n\n`;
          });
        }

        if (contextData.tweets && contextData.tweets.length > 0) {
          prompt += `Tweets (${contextData.tweets.length} results):\n`;
          contextData.tweets.forEach((tweet: any, i: number) => {
            prompt += `${i + 1}. User: @${tweet.user}\n`;
            prompt += `   Text: ${tweet.text}\n\n`;
          });
        }

        if (
          contextData.transcriptions &&
          contextData.transcriptions.length > 0
        ) {
          prompt += `YouTube Transcriptions (${contextData.transcriptions.length} results):\n`;
          contextData.transcriptions.forEach((trans: any, i: number) => {
            prompt += `${i + 1}. Video: ${trans.title}\n`;
            prompt += `   Content: ${trans.content}\n\n`;
          });
        }

        if (
          contextData.tiktokTranscriptions &&
          contextData.tiktokTranscriptions.length > 0
        ) {
          prompt += `TikTok Transcriptions (${contextData.tiktokTranscriptions.length} results):\n`;
          contextData.tiktokTranscriptions.forEach((trans: any, i: number) => {
            prompt += `${i + 1}. Title: ${trans.title}\n`;
            prompt += `   Description: ${trans.description}\n`;
            prompt += `   Transcription: ${trans.transcription}\n\n`;
          });
        }
      }

      prompt += `\nUser Question: ${message}\n\nPlease analyze the provided data and answer the user's question with insights, patterns, and key findings from the search results.`;

      const result = await model.generateContent(prompt);
      const response = await result.response;

      res.json({
        response: response.text(),
      });
    } catch (error) {
      console.error("AI API error:", error);
      res.status(500).json({ error: "Failed to get response from AI" });
    }
  });

  // Gemini AI chat route
  app.post("/api/gemini/chat", requireAuth, async (req, res) => {
    try {
      // Check if API key exists
      if (!process.env.GOOGLE_API_KEY) {
        console.error("GOOGLE_API_KEY is not set");
        return res.status(500).json({ error: "Gemini API key not configured" });
      }
      
      const { GoogleGenerativeAI } = await import("@google/generative-ai");
      const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);

      const model = genAI.getGenerativeModel({
        model: "gemini-2.5-flash",
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 4096,
        },
      });

      const { message, conversationHistory = [] } = req.body;

      if (!message) {
        console.log("ERROR: No message provided");
        return res.status(400).json({ error: "Message is required" });
      }

      // Build conversation context - map assistant role to model for Gemini API
      const chat = model.startChat({
        history: conversationHistory.map((msg: any) => ({
          role: msg.role === "assistant" ? "model" : msg.role,
          parts: [{ text: msg.content }],
        })),
      });

      // Add research mode prompt
      const researchPrompt = `You are an AI research assistant. Please provide thorough, well-researched responses with accurate information. When discussing data or statistics, be precise and cite reliable sources when possible. Focus on being helpful while maintaining accuracy.

User question: ${message}`;

      
      const result = await chat.sendMessage(researchPrompt);
      const response = await result.response;
      
      const responseText = response.text();
      
      res.json({
        content: responseText,
        role: "assistant",
      });
    } catch (error: any) {
      console.error("Gemini API error details:", {
        message: error?.message,
        status: error?.status,
        statusText: error?.statusText,
        response: error?.response,
        stack: error?.stack,
        fullError: error
      });
      
      // Return more detailed error message
      const errorMessage = error?.message || error?.statusText || "Failed to get response from Gemini";
      res.status(500).json({ 
        error: errorMessage,
        details: process.env.NODE_ENV === 'development' ? error?.message : undefined
      });
    }
  });

  // Google Trends API routes
  app.get("/api/google-trends/ai", requireAuth, async (req, res) => {
    try {
      const response = await fetch(
        "https://www.searchapi.io/api/v1/search?" +
          new URLSearchParams({
            engine: "google_trends",
            q: "AI",
            data_type: "RELATED_QUERIES",
            date: "today 1-m",
            api_key: process.env.SEARCHAPI_API_KEY!,
          }),
      );

      if (!response.ok) {
        throw new Error(`SearchAPI error: ${response.status}`);
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Error fetching AI trends:", error);
      res.status(500).json({ message: "Failed to fetch AI trends data" });
    }
  });

  app.get("/api/google-trends/crypto", requireAuth, async (req, res) => {
    try {
      const response = await fetch(
        "https://www.searchapi.io/api/v1/search?" +
          new URLSearchParams({
            engine: "google_trends",
            q: "crypto",
            data_type: "RELATED_QUERIES",
            date: "today 1-m",
            api_key: process.env.SEARCHAPI_API_KEY!,
          }),
      );

      if (!response.ok) {
        throw new Error(`SearchAPI error: ${response.status}`);
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Error fetching crypto trends:", error);
      res.status(500).json({ message: "Failed to fetch crypto trends data" });
    }
  });

  // YouTube Trending Analysis Proxy
  app.post("/api/youtube-trending-analysis", requireAuth, async (req, res) => {
    try {
      const { n_topics = 50, max_features = 10000, limit = 325 } = req.body;

      const response = await fetch(
        "https://tube-trends-percivallucena.replit.app/api/analyze",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            n_topics,
            max_features,
            limit,
          }),
        },
      );

      if (!response.ok) {
        throw new Error(`External API error: ${response.status}`);
      }

      const data = await response.json();

      // Extract all video IDs from the response to fetch summaries
      const videoIds: string[] = [];
      if (
        data.document_assignments &&
        Array.isArray(data.document_assignments)
      ) {
        data.document_assignments.forEach((topic: any) => {
          if (topic.related_videos && Array.isArray(topic.related_videos)) {
            topic.related_videos.forEach((video: any) => {
              if (video.video_id) {
                videoIds.push(video.video_id);
              }
            });
          }
        });
      }

      // Fetch summaries from database for the external video IDs
      let summaryMap: { [videoId: string]: string } = {};

      if (videoIds.length > 0) {
        try {
          console.log(
            "Fetching summaries for external video IDs:",
            videoIds.slice(0, 5),
          );
          const summaries = await storage.getYoutubeVideoSummaries(videoIds);
          console.log(
            "Database returned",
            summaries.length,
            "summaries for external IDs",
          );

          summaryMap = summaries.reduce(
            (acc, item) => {
              acc[item.videoid] = item.summary || "";
              return acc;
            },
            {} as { [videoId: string]: string },
          );
        } catch (error) {
          console.error("Error fetching video summaries:", error);
        }
      }

      // If no summaries found for external IDs, get all available summaries from database
      if (Object.keys(summaryMap).length === 0) {
        try {
          console.log(
            "No matches for external IDs, fetching all available summaries from database",
          );
          const allSummaries = await storage.getAllVideoSummaries();
          console.log(
            "Database has",
            allSummaries.length,
            "total video summaries",
          );

          // Since the external API doesn't provide related_videos, we need to create them
          // and assign our database summaries to mock videos for each topic
          if (
            data.document_assignments &&
            Array.isArray(data.document_assignments) &&
            allSummaries.length > 0
          ) {
            let summariesAdded = 0;
            let summaryIndex = 0;

            console.log("Creating related_videos with database summaries...");
            console.log("Available summaries:", allSummaries.length);
            console.log("Topics to process:", data.document_assignments.length);

            data.document_assignments.forEach(
              (topic: any, topicIndex: number) => {
                // Create related_videos array for each topic with 2-3 videos
                const videosPerTopic = Math.min(
                  3,
                  Math.ceil(
                    allSummaries.length / data.document_assignments.length,
                  ),
                );
                topic.related_videos = [];

                for (
                  let i = 0;
                  i < videosPerTopic && summaryIndex < allSummaries.length;
                  i++
                ) {
                  const dbVideo = allSummaries[summaryIndex];
                  if (dbVideo && dbVideo.videoid && dbVideo.summary) {
                    const video = {
                      video_id: dbVideo.videoid,
                      title: `Video ${dbVideo.videoid}`,
                      url: `https://www.youtube.com/watch?v=${dbVideo.videoid}`,
                      probability: Math.random() * 0.5 + 0.3, // Random probability between 0.3-0.8
                      summary: dbVideo.summary,
                      database_video_id: dbVideo.videoid,
                    };

                    topic.related_videos.push(video);
                    summariesAdded++;
                  }
                  summaryIndex++;
                }

                if (topic.related_videos.length > 0) {
                  console.log(
                    `Topic ${topicIndex} now has ${topic.related_videos.length} videos with summaries`,
                  );
                }
              },
            );

            console.log(
              "FINAL: Successfully created",
              summariesAdded,
              "videos with summaries across all topics",
            );

            // Debug: Log the first few videos to verify summary data
            if (data.document_assignments[0]?.related_videos?.length > 0) {
              console.log("First video in response:");
              const firstVideo = data.document_assignments[0].related_videos[0];
              console.log("- video_id:", firstVideo.video_id);
              console.log("- summary length:", firstVideo.summary?.length || 0);
              console.log(
                "- summary preview:",
                firstVideo.summary?.substring(0, 100) || "NO SUMMARY",
              );
            }
          }
        } catch (error) {
          console.error("Error fetching all video summaries:", error);
        }
      } else {
        // Merge summaries for matching video IDs
        if (
          data.document_assignments &&
          Array.isArray(data.document_assignments)
        ) {
          let summariesAdded = 0;

          data.document_assignments.forEach((topic: any) => {
            if (topic.related_videos && Array.isArray(topic.related_videos)) {
              topic.related_videos.forEach((video: any) => {
                if (video.video_id && summaryMap[video.video_id]) {
                  video.summary = summaryMap[video.video_id];
                  summariesAdded++;
                }
              });
            }
          });
          console.log(
            "Added",
            summariesAdded,
            "summaries for matching video IDs",
          );
        }
      }

      // Debug: Log final response structure
      // Create the final response that includes BOTH the original topics AND the enriched document assignments
      const finalResponse = {
        // Keep original API structure including the 20 topics with keywords
        ...data,
        // Ensure topics are included from original API response (these contain the keywords)
        topics: data.topics || [],
        // Add enriched document assignments for video modals (these contain the summaries)
        document_assignments: data.document_assignments,
      };

      console.log("=== FINAL RESPONSE DEBUG ===");
      console.log(
        `Sending response with ${finalResponse.topics?.length || 0} topics and ${finalResponse.document_assignments?.length || 0} document assignments`,
      );
      if (finalResponse.topics?.[0]) {
        console.log("First topic:", {
          topic_id: finalResponse.topics[0].topic_id,
          has_keywords: !!finalResponse.topics[0].top_keywords?.length,
          keywords_count: finalResponse.topics[0].top_keywords?.length || 0,
          keywords_preview:
            finalResponse.topics[0].top_keywords?.slice(0, 3) || [],
        });
      }
      if (finalResponse.document_assignments?.[0]?.related_videos?.[0]) {
        const firstVideo =
          finalResponse.document_assignments[0].related_videos[0];
        console.log("First video in document_assignments:", {
          video_id: firstVideo.video_id,
          has_summary: !!firstVideo.summary,
          summary_length: firstVideo.summary?.length || 0,
          summary_preview: firstVideo.summary?.substring(0, 50) || "NO SUMMARY",
        });
      }
      console.log("=== END RESPONSE DEBUG ===");

      res.json(finalResponse);
    } catch (error) {
      console.error("Error fetching YouTube trending analysis:", error);
      res.status(500).json({ message: "Failed to fetch trending analysis" });
    }
  });

  // News routes
  app.post("/api/news", requireAuth, async (req, res) => {
    try {
      const newsData = insertNewsSchema.parse(req.body);
      const savedNews = await storage.saveNews(newsData);
      res.status(201).json(savedNews);
    } catch (error) {
      console.error("Error saving news:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Invalid news data", 
          errors: error.errors 
        });
      }
      res.status(500).json({ message: "Failed to save news data" });
    }
  });

  app.get("/api/news", requireAuth, async (req, res) => {
    try {
      const { page, limit, search, sortBy, sortOrder } = paginationSchema.parse(req.query);
      const result = await storage.getNews({ page, limit, search, sortBy, sortOrder });
      res.json(result);
    } catch (error) {
      console.error("Error fetching news:", error);
      res.status(500).json({ message: "Failed to fetch news data" });
    }
  });

  app.get("/api/news/by-weeks", requireAuth, async (req, res) => {
    try {
      const result = await storage.getNewsByWeeks();
      res.json(result);
    } catch (error) {
      console.error("Error fetching news by weeks:", error);
      res.status(500).json({ message: "Failed to fetch news data by weeks" });
    }
  });

  // Cache for formatted news data (in-memory cache per week)
  const formattedNewsCache = new Map<string, any>();
  
  app.get("/api/news/by-weeks-formatted", async (req, res) => {
    try {
      const { reformatNewsContent } = await import("./gemini");
      const newsData = await storage.getNewsByWeeks();
      
      const formattedNews: any = {};
      
      for (const [week, items] of Object.entries(newsData)) {
        // Check if this week is already cached
        if (formattedNewsCache.has(week)) {
          formattedNews[week] = formattedNewsCache.get(week);
          console.log(`Using cached data for week ${week}`);
        } else {
          // Format and cache the data for this week
          console.log(`Formatting and caching data for week ${week}`);
          const formattedItems = await Promise.all(
            items.map(async (item: any) => {
              try {
                const reformatted = await reformatNewsContent(
                  item.header || "",
                  item.article || ""
                );
                
                return {
                  ...item,
                  formattedHeadline: reformatted.headline,
                  formattedDescription: reformatted.description,
                  formattedArticle: reformatted.article,
                };
              } catch (error) {
                console.error("Error reformatting news item:", error);
                return {
                  ...item,
                  formattedHeadline: item.header?.split(/Description:/i)[0]?.trim() || "",
                  formattedDescription: item.header?.split(/Description:/i)[1]?.trim() || "",
                  formattedArticle: item.article || "",
                };
              }
            })
          );
          
          // Store in cache
          formattedNewsCache.set(week, formattedItems);
          formattedNews[week] = formattedItems;
        }
      }
      
      res.json(formattedNews);
    } catch (error) {
      console.error("Error fetching formatted news by weeks:", error);
      res.status(500).json({ message: "Failed to fetch formatted news data" });
    }
  });

  // Cache for RAG formatted sources (in-memory cache by hash)
  const ragFormattedCache = new Map<string, string>();
  
  // Format RAG sources using Gemini (with caching)
  app.post("/api/format-rag-sources", async (req, res) => {
    try {
      const { formatRAGSources } = await import("./gemini");
      const { rawText } = req.body;
      
      if (!rawText || typeof rawText !== 'string') {
        return res.status(400).json({ message: "Raw text is required" });
      }
      
      // Create a simple hash of the raw text for cache key
      const cacheKey = Buffer.from(rawText).toString('base64').slice(0, 100);
      
      // Check cache first
      if (ragFormattedCache.has(cacheKey)) {
        console.log('Using cached RAG formatted sources');
        return res.json({ formattedText: ragFormattedCache.get(cacheKey) });
      }
      
      console.log('Formatting RAG sources with Gemini');
      const formattedText = await formatRAGSources(rawText);
      
      // Store in cache
      ragFormattedCache.set(cacheKey, formattedText);
      
      res.json({ formattedText });
    } catch (error) {
      console.error("Error formatting RAG sources:", error);
      res.status(500).json({ message: "Failed to format RAG sources" });
    }
  });

  // Google Drive API routes
  app.get("/api/drive/folder/:folderId", requireAuth, async (req, res) => {
    try {
      const { folderId } = req.params;
      const apiKey =
        process.env.GOOGLE_DRIVE_API_KEY || process.env.GOOGLE_API_KEY;

      if (!apiKey) {
        return res.status(500).json({
          message: "Google Drive API key not configured",
          error: "GOOGLE_DRIVE_API_KEY environment variable is required",
        });
      }

      // Fetch folder metadata
      const folderResponse = await fetch(
        `https://www.googleapis.com/drive/v3/files/${folderId}?key=${apiKey}&fields=name,id`,
      );

      if (!folderResponse.ok) {
        const error = await folderResponse.json();
        return res.status(folderResponse.status).json({
          message: "Failed to fetch folder metadata",
          error: error.error?.message || "Unknown Google Drive API error",
        });
      }

      const folderData = await folderResponse.json();

      // Fetch files in the folder
      const filesResponse = await fetch(
        `https://www.googleapis.com/drive/v3/files?key=${apiKey}&q='${folderId}' in parents&fields=files(id,name,mimeType,modifiedTime,size,webViewLink)&orderBy=modifiedTime desc`,
      );

      if (!filesResponse.ok) {
        const error = await filesResponse.json();
        return res.status(filesResponse.status).json({
          message: "Failed to fetch folder contents",
          error: error.error?.message || "Unknown Google Drive API error",
        });
      }

      const filesData = await filesResponse.json();

      const result = {
        name: folderData.name,
        folderId: folderData.id,
        files: filesData.files || [],
      };

      res.json(result);
    } catch (error) {
      console.error("Error fetching Google Drive folder:", error);
      res.status(500).json({
        message: "Failed to fetch Google Drive folder contents",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  // Upload crypto report to Google Drive
  app.post("/api/crypto/upload-to-drive", requireAuth, async (req, res) => {
    try {
      const { cryptoData } = req.body;

      if (!cryptoData || !Array.isArray(cryptoData)) {
        return res.status(400).json({
          message: "Missing required field: cryptoData array is required",
        });
      }

      const apiKey =
        process.env.GOOGLE_DRIVE_API_KEY || process.env.GOOGLE_API_KEY;

      if (!apiKey) {
        return res.status(500).json({
          message: "Google Drive API key not configured",
          error: "GOOGLE_DRIVE_API_KEY environment variable is required",
        });
      }

      const today = new Date();
      const dateStr = today.toISOString().split("T")[0];
      const fileName = `Crypto_Trends_${dateStr}.txt`;

      // Generate text report
      let report = `CRYPTO TRENDING REPORT\n`;
      report += `Generated: ${dateStr}\n`;
      report += `Top 100 Cryptocurrencies by 24h Change\n\n`;
      report += `${"=".repeat(80)}\n\n`;

      report += `${"Rank".padEnd(6)} ${"Name".padEnd(20)} ${"Symbol".padEnd(8)} ${"Price".padStart(12)} ${"24h %".padStart(10)} ${"7d %".padStart(10)} ${"Market Cap".padStart(15)}\n`;
      report += `${"-".repeat(80)}\n`;

      cryptoData.forEach((crypto: any) => {
        const rank = `#${crypto.cmc_rank}`.padEnd(6);
        const name = crypto.name.substring(0, 18).padEnd(20);
        const symbol = crypto.symbol.padEnd(8);
        const price =
          `$${crypto.quote.USD.price.toFixed(crypto.quote.USD.price < 1 ? 6 : 2)}`.padStart(
            12,
          );
        const change24h =
          `${crypto.quote.USD.percent_change_24h >= 0 ? "+" : ""}${crypto.quote.USD.percent_change_24h.toFixed(2)}%`.padStart(
            10,
          );
        const change7d =
          `${crypto.quote.USD.percent_change_7d >= 0 ? "+" : ""}${crypto.quote.USD.percent_change_7d.toFixed(2)}%`.padStart(
            10,
          );

        let marketCap = "";
        if (crypto.quote.USD.market_cap >= 1e12) {
          marketCap = `$${(crypto.quote.USD.market_cap / 1e12).toFixed(2)}T`;
        } else if (crypto.quote.USD.market_cap >= 1e9) {
          marketCap = `$${(crypto.quote.USD.market_cap / 1e9).toFixed(2)}B`;
        } else if (crypto.quote.USD.market_cap >= 1e6) {
          marketCap = `$${(crypto.quote.USD.market_cap / 1e6).toFixed(2)}M`;
        } else {
          marketCap = `$${crypto.quote.USD.market_cap.toFixed(2)}`;
        }
        marketCap = marketCap.padStart(15);

        report += `${rank} ${name} ${symbol} ${price} ${change24h} ${change7d} ${marketCap}\n`;
      });

      report += `\n${"-".repeat(80)}\n`;
      report += `Report generated at ${new Date().toISOString()}\n`;
      report += `Data provided by CoinMarketCap API\n`;

      // Try to upload to Google Drive using a workaround approach
      // Since API key has limited permissions, we'll create a public sharing approach
      const cryptoFolderId = "1_4B_wt3Sr5lkWyToS9vwbnXtLCsSBHQA";

      // Create a FormData-like request for file upload
      const boundary = "-------314159265358979323846";
      const delimiter = `\r\n--${boundary}\r\n`;
      const close_delim = `\r\n--${boundary}--`;

      const metadata = {
        name: fileName,
        parents: [cryptoFolderId],
      };

      const multipartRequestBody =
        delimiter +
        "Content-Type: application/json\r\n\r\n" +
        JSON.stringify(metadata) +
        delimiter +
        "Content-Type: text/plain\r\n\r\n" +
        report +
        close_delim;

      // Note: This approach requires OAuth2 authentication, not just API key
      // For now, return the report content with instructions
      res.json({
        message: "Google Drive upload requires OAuth2 authentication",
        fileName: fileName,
        reportContent: report,
        instructions:
          "The current API key only supports reading. For uploads, you would need OAuth2 credentials or a service account with write permissions.",
        suggestion:
          "Use the Download Report button to save locally, then manually upload to Google Drive.",
      });
    } catch (error) {
      console.error("Error uploading crypto report to Drive:", error);
      res.status(500).json({
        message: "Failed to upload crypto report to Google Drive",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  // Generate crypto report for download
  app.post("/api/crypto/download-report", requireAuth, async (req, res) => {
    try {
      const { cryptoData } = req.body;

      if (!cryptoData || !Array.isArray(cryptoData)) {
        return res.status(400).json({
          message: "Missing required field: cryptoData array is required",
        });
      }

      const today = new Date();
      const dateStr = today.toISOString().split("T")[0];
      const fileName = `Crypto_Trends_${dateStr}.txt`;

      // Generate text report
      let report = `CRYPTO TRENDING REPORT\n`;
      report += `Generated: ${dateStr}\n`;
      report += `Top 100 Cryptocurrencies by 24h Change\n\n`;
      report += `${"=".repeat(80)}\n\n`;

      report += `${"Rank".padEnd(6)} ${"Name".padEnd(20)} ${"Symbol".padEnd(8)} ${"Price".padStart(12)} ${"24h %".padStart(10)} ${"7d %".padStart(10)} ${"Market Cap".padStart(15)}\n`;
      report += `${"-".repeat(80)}\n`;

      cryptoData.forEach((crypto: any) => {
        const rank = `#${crypto.cmc_rank}`.padEnd(6);
        const name = crypto.name.substring(0, 18).padEnd(20);
        const symbol = crypto.symbol.padEnd(8);
        const price =
          `$${crypto.quote.USD.price.toFixed(crypto.quote.USD.price < 1 ? 6 : 2)}`.padStart(
            12,
          );
        const change24h =
          `${crypto.quote.USD.percent_change_24h >= 0 ? "+" : ""}${crypto.quote.USD.percent_change_24h.toFixed(2)}%`.padStart(
            10,
          );
        const change7d =
          `${crypto.quote.USD.percent_change_7d >= 0 ? "+" : ""}${crypto.quote.USD.percent_change_7d.toFixed(2)}%`.padStart(
            10,
          );

        let marketCap = "";
        if (crypto.quote.USD.market_cap >= 1e12) {
          marketCap = `$${(crypto.quote.USD.market_cap / 1e12).toFixed(2)}T`;
        } else if (crypto.quote.USD.market_cap >= 1e9) {
          marketCap = `$${(crypto.quote.USD.market_cap / 1e9).toFixed(2)}B`;
        } else if (crypto.quote.USD.market_cap >= 1e6) {
          marketCap = `$${(crypto.quote.USD.market_cap / 1e6).toFixed(2)}M`;
        } else {
          marketCap = `$${crypto.quote.USD.market_cap.toFixed(2)}`;
        }
        marketCap = marketCap.padStart(15);

        report += `${rank} ${name} ${symbol} ${price} ${change24h} ${change7d} ${marketCap}\n`;
      });

      report += `\n${"-".repeat(80)}\n`;
      report += `Report generated at ${new Date().toISOString()}\n`;
      report += `Data provided by CoinMarketCap API\n`;

      // Return as download
      res.setHeader("Content-Type", "text/plain");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${fileName}"`,
      );
      res.send(report);
    } catch (error) {
      console.error("Error generating crypto report:", error);
      res.status(500).json({
        message: "Failed to generate crypto report",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  // Influencers routes
  app.get("/api/influencers", requireAuth, async (req, res) => {
    try {
      // Get influencers from trusted sources (config tables and actual data)
      const influencers = await storage.getInfluencers();
      res.json(influencers);
    } catch (error) {
      console.error("Error fetching influencers:", error);
      res.status(500).json({ message: "Failed to fetch influencers" });
    }
  });

  app.post("/api/influencers/organize", requireAuth, async (req, res) => {
    try {
      const { influencers } = req.body;
      
      if (!influencers || !Array.isArray(influencers)) {
        return res.status(400).json({ message: "Influencers array is required" });
      }

      const { GoogleGenAI } = await import("@google/genai");
      const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
      
      const prompt = `You are an AI assistant that organizes influencer data. 
      Please organize the following list of influencers into meaningful categories based on their topics, platforms, and content types.
      Return a JSON response with categories and sorted influencers.
      
      Influencers data:
      ${JSON.stringify(influencers, null, 2)}
      
      Please respond with a JSON object in this format:
      {
        "categories": [
          {
            "name": "Category Name",
            "description": "Brief description",
            "influencers": ["name1", "name2"]
          }
        ],
        "summary": "Brief summary of the organization"
      }`;

      const response = await genAI.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      let organizedData;
      try {
        const responseText = response.text || "{}";
        organizedData = JSON.parse(responseText);
      } catch (parseError) {
        // If JSON parsing fails, return a basic organization
        organizedData = {
          categories: [
            {
              name: "All Influencers",
              description: "All available influencers from trusted sources",
              influencers: influencers.map((inf: any) => inf.name)
            }
          ],
          summary: "Influencers organized by MyBot AI"
        };
      }

      res.json(organizedData);
    } catch (error) {
      console.error("Error organizing influencers with AI:", error);
      res.status(500).json({ message: "Failed to organize influencers" });
    }
  });

  app.post("/api/influencers/chat/:name", requireAuth, async (req, res) => {
    try {
      const { name } = req.params;
      const { message } = req.body;
      
      if (!message) {
        return res.status(400).json({ message: "Message is required" });
      }

      // Get influencer details from database
      const influencer = await storage.getInfluencerByName(decodeURIComponent(name));
      
      if (!influencer) {
        return res.status(404).json({ message: "Influencer not found" });
      }

      const { GoogleGenAI } = await import("@google/genai");
      const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
      
      const contextPrompt = `You are having a conversation as ${name}, based on their content and expertise.
      
      Influencer Details:
      Name: ${influencer.name}
      Platform: ${influencer.platform}
      Topic/Expertise: ${influencer.topic || 'General'}
      Content Summary: ${influencer.content_summary || 'Various topics'}
      
      Please respond as ${name} would, drawing from their expertise in ${influencer.topic || 'their field'}.
      Keep responses helpful, authentic, and in character.
      
      User message: ${message}`;

      const response = await genAI.models.generateContent({
        model: "gemini-2.5-flash",
        contents: contextPrompt,
      });

      const reply = response.text || "Hello! I'm here to help based on my expertise.";

      res.json({
        influencer: influencer.name,
        message: reply,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error("Error in influencer chat:", error);
      res.status(500).json({ message: "Failed to generate response" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
