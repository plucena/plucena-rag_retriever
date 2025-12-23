import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { z } from "zod";
import {
  insertLinkedinConfigSchema,
  insertTweetsConfigSchema, insertTiktokVideosSchema, insertTiktokConfigSchema,
  insertYoutubeVideosSchema, insertYoutubeConfigSchema, insertYoutubeTranscriptionsAltSchema,
  insertPodcastDataSchema, insertPodcastsConfigSchema, insertScheduleConfigSchema, youtubeTranscriptionsAlt
} from "@shared/schema";
import { eq, and, isNotNull } from "drizzle-orm";
import { summarizeTranscription } from "./gemini";
import { db } from "./db";
import { setupAuth, isAuthenticated } from "./auth";
import axios from "axios";
import * as xml2js from "xml2js";

// Import flow tracking system
interface ImportFlow {
  id: string;
  type: 'youtube' | 'tiktok' | 'tweets' | 'tiktok-transcriptions' | 'podcasts' | 'tiktok-videos' | 'youtube-summarize' | 'podcasts-debug';
  status: 'running' | 'completed' | 'failed' | 'stopped';
  startTime: string;
  endTime?: string;
  progress?: {
    current: number;
    total: number;
    percentage: number;
  };
  stats?: {
    processed: number;
    errors: number;
    success: number;
  };
  currentItem?: string;
  message?: string;
  details?: any; // For storing debug results or additional data
}

// Global import flows tracker
const importFlows: Map<string, ImportFlow> = new Map();

// Helper functions for import flow tracking
async function startImportFlow(type: ImportFlow['type'], totalItems?: number): Promise<string> {
  const id = `${type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const flow: ImportFlow = {
    id,
    type,
    status: 'running',
    startTime: new Date().toISOString(),
    progress: totalItems ? { current: 0, total: totalItems, percentage: 0 } : undefined,
    stats: { processed: 0, errors: 0, success: 0 }
  };
  importFlows.set(id, flow);
  
  // Save to database
  try {
    await storage.createImportFlow({
      id,
      flowType: type,
      status: 'running',
      startTime: new Date(flow.startTime),
      progressCurrent: totalItems ? 0 : null,
      progressTotal: totalItems || null,
      statsProcessed: 0,
      statsErrors: 0,
      statsSuccess: 0
    });
  } catch (err) {
    console.error(`Failed to save import flow to database:`, err);
    console.error('Error details:', JSON.stringify(err, null, 2));
  }
  
  console.log(`Started import flow: ${id} (${type})`);
  return id;
}

function updateImportFlow(id: string, updates: Partial<ImportFlow>): void {
  const flow = importFlows.get(id);
  if (flow) {
    Object.assign(flow, updates);
    
    // Update progress percentage if current/total provided
    if (flow.progress && updates.progress) {
      flow.progress.percentage = Math.round((flow.progress.current / flow.progress.total) * 100);
    }
    
    importFlows.set(id, flow);
  }
}

function completeImportFlow(id: string, message?: string, stats?: ImportFlow['stats'], details?: any): void {
  const flow = importFlows.get(id);
  if (flow) {
    flow.status = 'completed';
    flow.endTime = new Date().toISOString();
    flow.message = message;
    if (stats) flow.stats = stats;
    if (details) flow.details = details;
    importFlows.set(id, flow);
    
    // Update in database
    storage.updateImportFlow(id, {
      status: 'completed',
      endTime: new Date(flow.endTime),
      message: message || null,
      statsProcessed: stats?.processed || null,
      statsErrors: stats?.errors || null,
      statsSuccess: stats?.success || null,
      details: details ? JSON.stringify(details) : null
    }).catch(err => console.error(`Failed to update import flow in database:`, err));
    
    console.log(`Completed import flow: ${id}`);
  }
}

function failImportFlow(id: string, error: string): void {
  const flow = importFlows.get(id);
  if (flow) {
    flow.status = 'failed';
    flow.endTime = new Date().toISOString();
    flow.message = error;
    importFlows.set(id, flow);
    
    // Update in database
    storage.updateImportFlow(id, {
      status: 'failed',
      endTime: new Date(flow.endTime),
      message: error
    }).catch(err => console.error(`Failed to update import flow in database:`, err));
    
    console.log(`Failed import flow: ${id} - ${error}`);
  }
}

function stopImportFlow(id: string): void {
  const flow = importFlows.get(id);
  if (flow) {
    flow.status = 'stopped';
    flow.endTime = new Date().toISOString();
    importFlows.set(id, flow);
    
    // Update in database
    storage.updateImportFlow(id, {
      status: 'stopped',
      endTime: new Date(flow.endTime)
    }).catch(err => console.error(`Failed to update import flow in database:`, err));
    
    console.log(`Stopped import flow: ${id}`);
  }
}

// Helper function to canonicalize TikTok URLs - ensures lookup symmetry with insertions
function canonicalizeTikTokUrl(url: string | number): string {
  if (!url) return '';
  
  const urlStr = String(url).trim();
  if (!urlStr) return '';
  
  try {
    // If it doesn't look like a TikTok URL, return empty
    if (!urlStr.includes('tiktok.com')) return '';
    
    // Parse the URL
    const urlObj = new URL(urlStr);
    
    // Only process TikTok domains
    if (!urlObj.hostname.endsWith('tiktok.com')) return '';
    
    // Validate pathname format: /@username/video/ID
    const pathMatch = urlObj.pathname.match(/^\/@([^/]+)\/video\/(\d+)\/?$/);
    if (!pathMatch) return '';
    
    const [, username, videoId] = pathMatch;
    return `https://www.tiktok.com/@${username}/video/${videoId}`;
  } catch {
    return '';
  }
}

// Helper function to canonicalize Twitter URLs - robust implementation using URL API
function canonicalizeTwitterUrl(url: string | number): string {
  if (!url) return '';
  
  const urlStr = String(url).trim();
  if (!urlStr) return '';
  
  try {
    // Handle different Twitter URL variants
    let normalizedUrl = urlStr.toLowerCase();
    
    // Convert all Twitter domains to x.com
    normalizedUrl = normalizedUrl
      .replace(/https?:\/\/(?:www\.|m\.|mobile\.)?twitter\.com/g, 'https://x.com')
      .replace(/https?:\/\/(?:www\.)?x\.com/g, 'https://x.com');
    
    // If it's not a Twitter/X URL, return empty string
    if (!normalizedUrl.includes('x.com') && !normalizedUrl.includes('twitter.com')) {
      return '';
    }
    
    // Ensure it starts with https://x.com
    if (!normalizedUrl.startsWith('https://x.com')) {
      return '';
    }
    
    // Parse URL to handle components properly
    const parsedUrl = new URL(normalizedUrl);
    
    // Normalize pathname and remove trailing slash
    let pathname = parsedUrl.pathname.replace(/\/+$/, '');
    if (!pathname) pathname = '';
    
    // Construct canonical URL without query params or fragments
    return `https://x.com${pathname}`;
    
  } catch (error) {
    // If URL parsing fails, try to extract tweet ID if it's numeric
    const numericMatch = urlStr.match(/\d{15,}/); // Twitter snowflake IDs are typically 15+ digits
    if (numericMatch) {
      return `https://x.com/i/web/status/${numericMatch[0]}`;
    }
    return '';
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication
  setupAuth(app);

  // Clean up any stuck "running" flows from previous server sessions
  try {
    await storage.cleanupStuckImportFlows();
    console.log('Cleaned up stuck import flows from previous sessions');
  } catch (err) {
    console.error('Failed to cleanup stuck import flows:', err);
  }

  // Apply authentication middleware to all routes except auth routes and assets
  app.use((req, res, next) => {
    // Skip auth for static files, auth endpoints, scheduler endpoints, and Vite dev assets
    if (req.path.startsWith('/api/auth/') || 
        req.path === '/api/tweets/import' ||  // Allow scheduler to trigger tweets import
        req.path === '/api/podcasts/import' ||  // Allow scheduler to trigger podcasts import
        req.path === '/api/youtube/import' ||  // Allow scheduler to trigger youtube import
        req.path === '/api/tiktok/import' ||  // Allow scheduler to trigger tiktok import
        req.path === '/api/tiktok/transcriptions/import' ||  // Allow scheduler to trigger tiktok transcriptions import
        req.path === '/api/youtube/transcriptions/import' ||  // Allow scheduler to trigger youtube transcriptions import
        req.path.startsWith('/@') ||  // Vite dev assets
        req.path.startsWith('/src/') || // Vite source files  
        req.path.startsWith('/node_modules/') ||
        req.path.endsWith('.js') || 
        req.path.endsWith('.css') || 
        req.path.endsWith('.ico') ||
        req.path.endsWith('.map') ||
        req.path.endsWith('.ts') ||
        req.path.endsWith('.tsx')) {
      return next();
    }
    return isAuthenticated(req, res, next);
  });
  // Import flows monitoring endpoints
  app.get("/api/import-flows/status", async (req, res) => {
    try {
      const flows = Array.from(importFlows.values()).sort((a, b) => 
        new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
      );
      res.json(flows);
    } catch (error) {
      console.error("Import flows status error:", error);
      res.status(500).json({ error: "Failed to fetch import flows status" });
    }
  });

  // Dashboard import flows endpoint - get latest 20 from database
  app.get("/api/dashboard/import-flows", async (req, res) => {
    try {
      const flows = await storage.getImportFlows(20);
      res.json(flows);
    } catch (error) {
      console.error("Dashboard import flows error:", error);
      res.status(500).json({ error: "Failed to fetch import flows" });
    }
  });

  app.delete("/api/import-flows/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const flow = importFlows.get(id);
      if (!flow) {
        return res.status(404).json({ error: "Import flow not found" });
      }
      
      if (flow.status === 'running') {
        stopImportFlow(id);
        res.json({ message: "Import flow stopped successfully" });
      } else {
        importFlows.delete(id);
        res.json({ message: "Import flow removed successfully" });
      }
    } catch (error) {
      console.error("Stop import flow error:", error);
      res.status(500).json({ error: "Failed to stop import flow" });
    }
  });

  // Dashboard stats
  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error("Dashboard stats error:", error);
      res.status(500).json({ 
        error: "Failed to fetch dashboard stats",
        errorMessage: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // LinkedIn config routes (keep config for Trusted Sources)
  app.get("/api/linkedin/config", async (req, res) => {
    try {
      const config = await storage.getLinkedInConfig();
      res.json(config);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch LinkedIn config" });
    }
  });

  app.post("/api/linkedin/config", async (req, res) => {
    try {
      const configData = insertLinkedinConfigSchema.parse(req.body);
      const config = await storage.createLinkedInConfig(configData);
      res.status(201).json(config);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create LinkedIn config" });
    }
  });

  app.delete("/api/linkedin/config/:name", async (req, res) => {
    try {
      const { name } = req.params;
      await storage.deleteLinkedInConfig(decodeURIComponent(name));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete LinkedIn config" });
    }
  });

  // Tweets config routes (keep config for Trusted Sources)
  app.get("/api/tweets/config", async (req, res) => {
    try {
      const config = await storage.getTweetsConfig();
      res.json(config);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tweets config" });
    }
  });

  app.post("/api/tweets/config", async (req, res) => {
    try {
      const configData = insertTweetsConfigSchema.parse(req.body);
      const config = await storage.createTweetsConfig(configData);
      res.status(201).json(config);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create tweets config" });
    }
  });

  app.delete("/api/tweets/config/:tweeterUrl", async (req, res) => {
    try {
      const { tweeterUrl } = req.params;
      await storage.deleteTweetsConfig(decodeURIComponent(tweeterUrl));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete tweets config" });
    }
  });

  // Schedule config routes
  app.get("/api/schedule/config", async (req, res) => {
    try {
      const jobType = req.query.jobType as string | undefined;
      const configs = await storage.getScheduleConfigs(jobType);
      res.json(configs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch schedule configs" });
    }
  });

  app.post("/api/schedule/config", async (req, res) => {
    try {
      const configData = insertScheduleConfigSchema.parse(req.body);
      const config = await storage.createScheduleConfig(configData);
      res.status(201).json(config);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create schedule config" });
    }
  });

  app.put("/api/schedule/config/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const configData = insertScheduleConfigSchema.partial().parse(req.body);
      const config = await storage.updateScheduleConfig(parseInt(id), configData);
      res.json(config);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update schedule config" });
    }
  });

  app.delete("/api/schedule/config/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteScheduleConfig(parseInt(id));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete schedule config" });
    }
  });

  // Tweets import functionality (writes to youtube_transcriptions_alt, not old tweets table)
  // Global lock for Tweets import to prevent concurrent executions
  let tweetsImportLock = false;

  // Stop Tweets Import Flow
  app.post("/api/tweets/stop-import", isAuthenticated, async (req, res) => {
    try {
      // Reset the import lock
      tweetsImportLock = false;
      console.log("Tweets import stopped and lock released");
      
      res.json({
        message: "Tweets import flow stopped successfully",
        status: "stopped"
      });
    } catch (error: any) {
      console.error("Error stopping tweets import:", error);
      res.status(500).json({ 
        error: error.message || "Failed to stop tweets import",
        message: "Failed to stop tweets import"
      });
    }
  });

  // Tweets import endpoint (no auth required - protected by import lock)
  app.post("/api/tweets/import", async (req, res) => {
    req.setTimeout(600000); // 10 minutes timeout for all profiles
    
    // Check if import is already running
    if (tweetsImportLock) {
      return res.status(429).json({
        error: "Tweets import is already in progress. Please wait for it to complete.",
        message: "Import already running"
      });
    }

    try {
      // Set the lock
      tweetsImportLock = true;
      console.log("Starting Tweets import process...");

      // Step 1: Get all Twitter profile configurations
      const twitterConfigs = await storage.getTweetsConfig();
      console.log(`Found ${twitterConfigs.length} enabled Twitter configurations`);

      if (twitterConfigs.length === 0) {
        return res.json({
          message: "No Twitter configurations found",
          totalTweets: 0,
          totalErrors: 0,
          profilesProcessed: 0,
          results: [],
          errors: []
        });
      }

      // Start import flow tracking
      const flowId = await startImportFlow('tweets', twitterConfigs.length);

      const results: any[] = [];
      const errors: any[] = [];
      let totalProcessed = 0;
      let totalErrors = 0;
      let totalNewInserts = 0;
      let totalSkipped = 0;

      // Step 2: Process each Twitter profile
      for (let i = 0; i < twitterConfigs.length; i++) {
        const config = twitterConfigs[i];
        try {
          console.log(`Processing Twitter profile: ${config.tweeterUrl}`);
          
          // Update import flow progress
          updateImportFlow(flowId, {
            progress: { current: i, total: twitterConfigs.length, percentage: Math.round((i / twitterConfigs.length) * 100) },
            currentItem: `Twitter: ${config.tweeterUrl}`,
            stats: { processed: totalProcessed, errors: totalErrors, success: totalNewInserts }
          });

          // Check how many tweets this profile already has in youtube_transcriptions_alt  
          const username = config.tweeterUrl.replace(/.*twitter\.com\/|.*x\.com\//, '').replace(/\/$/, '');
          // For now, get all transcriptions and filter manually - we can optimize this later
          const allTwitterTranscriptions = await db.select().from(youtubeTranscriptionsAlt)
            .where(and(eq(youtubeTranscriptionsAlt.channelName, username), eq(youtubeTranscriptionsAlt.mediaType, 'Twitter')));
          const existingTweets = allTwitterTranscriptions;
          console.log(`${config.tweeterUrl} has ${existingTweets.length} existing tweets`);

          // Step 3: Start Apify actor run for Twitter scraping
          const apifyResponse = await fetch('https://api.apify.com/v2/acts/nfp1fpt5gUlBwPcor/runs', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${process.env.APIFY_API_TOKEN}`
            },
            body: JSON.stringify({
              maxItems: 200,
              sort: "Latest",
              startUrls: [config.tweeterUrl],
              memory: 128
            })
          });

          if (!apifyResponse.ok) {
            throw new Error(`Failed to start Apify run for ${config.tweeterUrl}`);
          }

          const runData = await apifyResponse.json();
          const runId = runData.data.id;
          console.log(`Started Apify run ${runId} for ${config.tweeterUrl}`);

          // Step 4: Wait for the run to complete and get results
          let runStatus = 'RUNNING';
          let attempts = 0;
          const maxAttempts = 60; // 10 minutes max wait

          while (runStatus === 'RUNNING' && attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10 seconds
            attempts++;

            const statusResponse = await fetch(`https://api.apify.com/v2/acts/nfp1fpt5gUlBwPcor/runs/${runId}`, {
              headers: {
                "Authorization": `Bearer ${process.env.APIFY_API_TOKEN}`
              }
            });

            if (statusResponse.ok) {
              const statusData = await statusResponse.json();
              runStatus = statusData.data.status;
              console.log(`Run status for ${config.tweeterUrl}: ${runStatus}`);
            }
          }

          if (runStatus !== 'SUCCEEDED') {
            throw new Error(`Apify run failed or timed out for ${config.tweeterUrl}. Status: ${runStatus}`);
          }

          // Step 5: Fetch the scraped data
          const datasetResponse = await fetch(`https://api.apify.com/v2/datasets/${runData.data.defaultDatasetId}/items?clean=true&format=json`, {
            headers: {
              "Authorization": `Bearer ${process.env.APIFY_API_TOKEN}`
            }
          });

          if (!datasetResponse.ok) {
            throw new Error(`Failed to fetch dataset for ${config.tweeterUrl}`);
          }

          const tweets = await datasetResponse.json();
          console.log(`Found ${tweets.length} tweets for ${config.tweeterUrl}, ${existingTweets.length} already in database`);


          // Step 6: Get existing tweet IDs and canonicalize them for duplicate detection
          const existingTweetIds = new Set<string>();
          for (const existingTweet of existingTweets) {
            if (existingTweet.videoId) {
              const canonicalUrl = canonicalizeTwitterUrl(existingTweet.videoId);
              if (canonicalUrl) {
                existingTweetIds.add(canonicalUrl);
              }
              // Also add the original value for safety
              existingTweetIds.add(String(existingTweet.videoId));
            }
          }

          // Step 7: Insert new tweets into database
          let profileProcessed = 0;
          let profileSkipped = 0;
          let profileErrors = 0;

          for (const tweet of tweets) {
            try {
              // ID validation: ensure tweet.id exists and convert to string
              if (!tweet.id) {
                console.warn(`Skipping tweet with no ID for ${config.tweeterUrl}`);
                profileErrors++;
                continue;
              }
              
              // Keep tweet ID as string to preserve 64-bit precision (Twitter snowflake IDs)
              const tweetId = String(tweet.id);
              
              // Validate that tweetId is a valid snowflake ID (should be numeric and long)
              if (!/^\d{15,}$/.test(tweetId)) {
                console.warn(`Skipping tweet with invalid ID format: ${tweetId} for ${config.tweeterUrl}`);
                profileErrors++;
                continue;
              }
              
              // Construct canonical Twitter URL for videoId
              let twitterUrl = '';
              if (tweet.url && (tweet.url.includes('twitter.com') || tweet.url.includes('x.com'))) {
                // Use and canonicalize the URL from Apify
                twitterUrl = canonicalizeTwitterUrl(tweet.url);
              } else if (tweet.author?.userName && tweetId) {
                // Construct canonical URL using username and tweet ID
                const username = tweet.author.userName.toLowerCase().replace(/[^a-z0-9_]/g, '');
                twitterUrl = `https://x.com/${username}/status/${tweetId}`;
              }
              
              // Fallback to generic Twitter status URL if no valid URL constructed
              if (!twitterUrl) {
                twitterUrl = `https://x.com/i/web/status/${tweetId}`;
              }
              
              // Check for duplicates using the canonical URL
              if (existingTweetIds.has(twitterUrl)) {
                profileSkipped++;
                continue;
              }

              const tweetData = {
                videoId: twitterUrl,
                transcript: tweet.fullText || '',
                title: tweet.fullText || '',
                channelName: tweet.author?.userName || '',
                uploadDate: tweet.createdAt ? new Date(tweet.createdAt) : new Date(),
                mediaType: 'Twitter',
              };

              // Use insert to handle potential duplicates gracefully  
              await storage.insertYouTubeTranscription(tweetData);
              profileProcessed++;
            } catch (tweetError: any) {
              // Check if it's a duplicate key error and handle gracefully
              if (tweetError.message?.includes('duplicate key value')) {
                profileSkipped++;
                continue;
              }
              console.error(`Error processing tweet for ${config.tweeterUrl}:`, tweetError.message);
              profileErrors++;
            }
          }

          totalProcessed += profileProcessed;
          totalErrors += profileErrors;
          totalNewInserts += profileProcessed;
          totalSkipped += profileSkipped;
          
          results.push({
            profileName: config.tweeterUrl,
            searchTerms: config.tweeterUrl,
            totalTweetsFound: tweets.length,
            existingInDatabase: existingTweets.length,
            newTweetsImported: profileProcessed,
            skippedDuplicates: profileSkipped,
            errors: profileErrors
          });

        } catch (profileError) {
          const errorMessage = profileError instanceof Error ? profileError.message : String(profileError);
          console.error(`Error processing profile ${config.tweeterUrl}:`, errorMessage);
          totalErrors++;
          errors.push({
            profileName: config.tweeterUrl,
            error: errorMessage
          });
        }
      }

      console.log(`Tweets import completed. New: ${totalNewInserts}, Skipped: ${totalSkipped}, Errors: ${totalErrors}`);

      // Complete import flow tracking
      completeImportFlow(flowId, 
        `Tweets import completed. ${totalNewInserts} new tweets, ${totalSkipped} existing skipped from ${twitterConfigs.length} profiles.`,
        { processed: totalNewInserts + totalSkipped, errors: totalErrors, success: totalNewInserts }
      );

      res.json({
        message: `Tweets import completed. ${totalNewInserts} new tweets, ${totalSkipped} existing skipped from ${twitterConfigs.length} profiles.`,
        totalTweets: totalNewInserts,
        totalNewInserts: totalNewInserts,
        totalSkipped: totalSkipped,
        totalErrors: totalErrors,
        profilesProcessed: twitterConfigs.length,
        results: results,
        errors: errors
      });

    } catch (error: any) {
      console.error("Error in Tweets import:", error);
      
      // Fail import flow tracking
      const flowId = Array.from(importFlows.values()).find(f => f.type === 'tweets' && f.status === 'running')?.id;
      if (flowId) {
        failImportFlow(flowId, error.message || "Tweets import failed");
      }

      res.status(500).json({ 
        error: error.message || "Failed to import tweets",
        message: "Tweets import failed"
      });
    } finally {
      // Always release the lock
      tweetsImportLock = false;
      console.log("Tweets import lock released");
    }
  });

  // TikTok routes
  app.get("/api/tiktok/videos", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const search = req.query.search as string;
      const parsed = req.query.parsed as string;
      
      const result = await storage.getTikTokVideos(limit, offset, search, parsed);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch TikTok videos" });
    }
  });

  app.get("/api/tiktok/transcriptions", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const search = req.query.search as string;
      
      const result = await storage.getTikTokTranscriptions(limit, offset, search);
      res.json(result);
    } catch (error) {
      console.error("Error fetching TikTok transcriptions:", error);
      res.status(500).json({ error: "Failed to fetch TikTok transcriptions" });
    }
  });

  app.get("/api/tiktok/transcriptions/:videoUrl", async (req, res) => {
    try {
      const rawVideoUrl = decodeURIComponent(req.params.videoUrl);
      // NORMALIZE URL TO CANONICAL FORMAT FOR LOOKUP SYMMETRY
      const canonicalUrl = canonicalizeTikTokUrl(rawVideoUrl);
      if (!canonicalUrl) {
        return res.status(400).json({ error: "Invalid TikTok URL format" });
      }
      
      const transcription = await storage.getTikTokTranscription(canonicalUrl);
      if (!transcription) {
        return res.status(404).json({ error: "TikTok transcription not found" });
      }
      res.json(transcription);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch TikTok transcription" });
    }
  });

  // Global lock for TikTok transcriptions import
  let tiktokTranscriptionsImportLock = false;

  // TikTok Transcriptions Import Flow (no auth required - accessible to scheduler)
  app.post("/api/tiktok/transcriptions/import", async (req, res) => {
    req.setTimeout(1800000); // 30 minutes timeout
    
    // Check if import is already running
    if (tiktokTranscriptionsImportLock) {
      return res.status(429).json({
        error: "TikTok transcriptions import is already in progress. Please wait for it to complete.",
        message: "Import already running"
      });
    }

    try {
      // Set the lock
      tiktokTranscriptionsImportLock = true;
      console.log("Starting TikTok transcriptions import process...");

      // Step 1: Get all unparsed TikTok videos
      const unparsedVideos = await storage.getUnparsedTikTokVideos();
      console.log(`[TikTok Import] Found ${unparsedVideos.length} unparsed TikTok videos`);
      console.log(`[TikTok Import] First 3 videos:`, unparsedVideos.slice(0, 3).map(v => ({ videoId: v.videoId, channelName: v.channelName })));

      if (unparsedVideos.length === 0) {
        return res.json({
          message: "No unparsed TikTok videos found",
          totalTranscriptions: 0,
          totalErrors: 0,
          videosProcessed: 0,
          results: [],
          errors: []
        });
      }

      // Start import flow tracking
      const flowId = await startImportFlow('tiktok-transcriptions', unparsedVideos.length);

      const results: any[] = [];
      const errors: any[] = [];
      let totalProcessed = 0;
      let totalErrors = 0;

      // Step 2: Process each video for transcription
      for (let i = 0; i < unparsedVideos.length; i++) {
        const video = unparsedVideos[i];
        try {
          // Build proper TikTok URL for Apify
          const tiktokVideoUrl = `https://www.tiktok.com/@${video.channelName}/video/${video.videoId}`;
          console.log(`Processing TikTok video: ${tiktokVideoUrl}`);
          
          // Update import flow progress
          updateImportFlow(flowId, {
            progress: { current: i, total: unparsedVideos.length, percentage: Math.round((i / unparsedVideos.length) * 100) },
            currentItem: `${video.channelName || 'Unknown'}: ${tiktokVideoUrl}`,
            stats: { processed: totalProcessed, errors: totalErrors, success: totalProcessed }
          });

          // Step 3: Start Apify actor run for video transcription
          const apifyResponse = await fetch('https://api.apify.com/v2/acts/xXOR6XE5SNC1QD138/runs', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${process.env.APIFY_API_TOKEN}`
            },
            body: JSON.stringify({
              best_effort: false,
              video_url: tiktokVideoUrl,  // Send proper TikTok URL instead of just ID
              memory: 256
            })
          });

          if (!apifyResponse.ok) {
            throw new Error(`Failed to start Apify run for ${tiktokVideoUrl}`);
          }

          const runData = await apifyResponse.json();
          const runId = runData.data.id;
          console.log(`Started Apify run ${runId} for ${tiktokVideoUrl}`);

          // Step 4: Wait for the run to complete
          let runStatus = 'RUNNING';
          let attempts = 0;
          const maxAttempts = 30; // 5 minutes max wait per video

          while (runStatus === 'RUNNING' && attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10 seconds
            attempts++;

            const statusResponse = await fetch(`https://api.apify.com/v2/acts/xXOR6XE5SNC1QD138/runs/${runId}`, {
              headers: {
                "Authorization": `Bearer ${process.env.APIFY_API_TOKEN}`
              }
            });

            if (statusResponse.ok) {
              const statusData = await statusResponse.json();
              runStatus = statusData.data.status;
              console.log(`Run status for ${tiktokVideoUrl}: ${runStatus}`);
            }
          }

          if (runStatus !== 'SUCCEEDED') {
            throw new Error(`Apify run failed or timed out for ${tiktokVideoUrl}. Status: ${runStatus}`);
          }

          // Step 5: Fetch the transcription data
          const datasetResponse = await fetch(`https://api.apify.com/v2/datasets/${runData.data.defaultDatasetId}/items?clean=true&format=json`, {
            headers: {
              "Authorization": `Bearer ${process.env.APIFY_API_TOKEN}`
            }
          });

          if (!datasetResponse.ok) {
            throw new Error(`Failed to fetch dataset for ${tiktokVideoUrl}`);
          }

          const transcriptionData = await datasetResponse.json();
          console.log(`[DEBUG] Raw Apify response for ${tiktokVideoUrl}:`, JSON.stringify(transcriptionData, null, 2));

          // Step 6: Insert transcription into database and mark as parsed
          if (transcriptionData && transcriptionData.length > 0) {
            const transcription = transcriptionData[0];
            console.log(`[DEBUG] Processing single transcription object:`, JSON.stringify(transcription, null, 2));
            
            // Normalize TikTok URL to canonical format
            const normalizeTikTokUrl = (url: any): string | null => {
              if (!url || typeof url !== 'string') return null;
              
              try {
                const urlObj = new URL(url);
                
                // Only process TikTok domains
                if (!urlObj.hostname.endsWith('tiktok.com')) return null;
                
                // Normalize to www.tiktok.com
                const normalizedHost = 'www.tiktok.com';
                
                // Validate pathname format: /@username/video/ID
                const pathMatch = urlObj.pathname.match(/^\/@([^/]+)\/video\/(\d+)\/?$/);
                if (!pathMatch) return null;
                
                const [, username, videoId] = pathMatch;
                return `https://${normalizedHost}/@${username}/video/${videoId}`;
              } catch {
                return null;
              }
            };

            // Extract @username and video ID from any string and build canonical URL
            const extractTikTokUrl = (text: any): string | null => {
              if (!text || typeof text !== 'string') return null;
              
              // Try to extract username and video ID from various patterns
              const patterns = [
                /@([^/\s]+)\/video\/(\d+)/,  // Standard pattern
                /tiktok\.com\/@([^/\s]+)\/video\/(\d+)/,  // With domain
                /@([^/\s]+).*?(\d+)/  // Username with any-length numeric ID
              ];
              
              for (const pattern of patterns) {
                const match = text.match(pattern);
                if (match) {
                  const [, username, videoId] = match;
                  return `https://www.tiktok.com/@${username}/video/${videoId}`;
                }
              }
              
              return null;
            };

            // Generic DFS to find URLs anywhere in the data structure
            const findTikTokUrlInData = (obj: any, depth = 0, visited = new Set()): string | null => {
              if (depth > 6 || !obj || visited.has(obj)) return null;
              visited.add(obj);
              
              // Handle strings - check for URLs and extract patterns
              if (typeof obj === 'string') {
                // First try direct normalization
                const normalized = normalizeTikTokUrl(obj);
                if (normalized) return normalized;
                
                // Then try pattern extraction
                const extracted = extractTikTokUrl(obj);
                if (extracted) return extracted;
                
                return null;
              }
              
              // Handle arrays
              if (Array.isArray(obj)) {
                for (const item of obj) {
                  const found = findTikTokUrlInData(item, depth + 1, visited);
                  if (found) return found;
                }
                return null;
              }
              
              // Handle objects
              if (typeof obj === 'object') {
                // Check URL-likely fields first
                const urlFields = ['url', 'shareUrl', 'canonicalUrl', 'video_url', 'link', 'webUrl', 'href'];
                for (const field of urlFields) {
                  if (obj[field]) {
                    const found = findTikTokUrlInData(obj[field], depth + 1, visited);
                    if (found) return found;
                  }
                }
                
                // Then check all other properties
                for (const [key, value] of Object.entries(obj)) {
                  if (!urlFields.includes(key)) {
                    const found = findTikTokUrlInData(value, depth + 1, visited);
                    if (found) return found;
                  }
                }
              }
              
              return null;
            };

            // Get valid canonical TikTok URL with comprehensive extraction
            const getValidVideoUrl = (transcription: any, video: any): string | null => {
              // First try comprehensive data extraction
              const datasetUrl = findTikTokUrlInData(transcription);
              if (datasetUrl) return datasetUrl;
              
              // Fallback to constructed URL if we have the parts
              if (video.channelName && video.platformVideoId) {
                return `https://www.tiktok.com/@${video.channelName}/video/${video.platformVideoId}`;
              }
              
              return null;
            };

            // Enhanced recursive extraction with guarded DFS
            const extractFromData = (data: any, fieldOptions: string[], depth = 0, visited = new Set()): string => {
              if (depth > 4 || !data || typeof data !== 'object' || visited.has(data)) return '';
              visited.add(data);
              
              // First try direct fields
              for (const field of fieldOptions) {
                if (data[field] && typeof data[field] === 'string' && data[field].trim()) {
                  return data[field].trim();
                }
              }
              
              // Then traverse all object properties (not just known containers)
              for (const [key, value] of Object.entries(data)) {
                if (value && typeof value === 'object' && !Array.isArray(value)) {
                  const result = extractFromData(value, fieldOptions, depth + 1, visited);
                  if (result) return result;
                }
              }
              
              return '';
            };

            const extractTranscriptText = (data: any): string => {
              // Try direct text fields first (recursive nested search)
              const textFields = ['captionsText', 'captions_text', 'transcript', 'text', 'autoCaptions', 'auto_captions'];
              let result = extractFromData(data, textFields);
              if (result) return result;
              
              // Handle subtitle arrays recursively
              const checkArrays = (obj: any, depth = 0): string => {
                if (depth > 3 || !obj || typeof obj !== 'object') return '';
                
                const arrayFields = ['subtitles', 'captions'];
                for (const field of arrayFields) {
                  if (Array.isArray(obj[field])) {
                    const segments = obj[field]
                      .map(s => {
                        if (typeof s === 'string') return s;
                        return s.text || s.caption || s.line || s.content || s.voiceToText || '';
                      })
                      .filter(text => text && text.trim())
                      .map(text => text.trim());
                    
                    if (segments.length > 0) {
                      return segments.join(' ').replace(/\s+/g, ' ').trim();
                    }
                  }
                }
                
                // Check nested containers for arrays
                const nestedContainers = ['pageFunctionResult', 'result', 'output', 'data', 'video'];
                for (const container of nestedContainers) {
                  if (obj[container]) {
                    const found = checkArrays(obj[container], depth + 1);
                    if (found) return found;
                  }
                }
                
                return '';
              };
              
              result = checkArrays(data);
              if (result) return result;
              
              return extractFromData(data, ['content', 'videoText']);
            };

            // STRICT CANONICAL URL GATING: Only insert records with valid canonical TikTok URLs
            const canonical = getValidVideoUrl(transcription, video);
            if (!canonical) {
              console.warn(`SKIPPING transcription for ${video.platformVideoId} - no valid canonical TikTok URL found`);
              console.warn(`Available data keys:`, transcription && typeof transcription === 'object' ? Object.keys(transcription) : 'Invalid data');
              continue; // Skip this record entirely
            }

            // Safe debug logging with guards
            if (transcription && typeof transcription === 'object') {
              console.log(`Available top-level keys:`, Object.keys(transcription));
              if (transcription.pageFunctionResult && typeof transcription.pageFunctionResult === 'object') {
                console.log(`pageFunctionResult keys:`, Object.keys(transcription.pageFunctionResult));
              }
              if (transcription.result && typeof transcription.result === 'object') {
                console.log(`result keys:`, Object.keys(transcription.result));
              }
            }

            // Extract fields with debugging
            const extractedTitle = extractFromData(transcription, ['video_title', 'title', 'name', 'shareTitle']) || (transcription.videoDetails?.title || transcription.metadata?.title || '');
            const extractedSummary = extractFromData(transcription, ['video_description', 'caption', 'description', 'desc']) || (transcription.videoDetails?.description || transcription.metadata?.description || '');
            const extractedTranscription = extractTranscriptText(transcription);

            console.log(`[DEBUG] Field extraction results for ${video.platformVideoId}:`);
            console.log(`  Title: "${extractedTitle}"`);
            console.log(`  Summary: "${extractedSummary}"`);
            console.log(`  Transcription: "${extractedTranscription?.substring(0, 100)}..."`);

            const transcriptionRecord = {
              title: extractedTitle,
              summary: extractedSummary,
              transcript: extractedTranscription,
              videoId: canonical, // Primary key - GUARANTEED valid canonical TikTok URL
              uploadDate: video.uploadDate, // Maps to upload_date column - gets value from tiktok_videos table
              mediaType: "TikTok", // Maps to media_type column - always "TikTok" for this import flow
              channelName: video.channelName // Maps to channel_name column - gets value from tiktok_videos table
            };

            console.log(`[DEBUG] Final transcription record for ${video.platformVideoId}:`, JSON.stringify(transcriptionRecord, null, 2));
            
            console.log(`[DEBUG] About to call storage.upsertTikTokTranscription for video ${video.platformVideoId}`);
            const savedTranscription = await storage.upsertTikTokTranscription(transcriptionRecord);
            console.log(`[DEBUG] storage.upsertTikTokTranscription returned:`, JSON.stringify(savedTranscription, null, 2));
            totalProcessed++;
            console.log(`[DEBUG] Successfully saved transcription to database for ${video.platformVideoId}`);
          } else {
            console.log(`No transcription data found for ${video.platformVideoId}`);
          }

          // Always mark video as parsed to avoid reprocessing (even if no transcription found)
          await storage.updateTikTokVideo(video.videoId, { parsed: true });
          console.log(`Marked ${video.platformVideoId} as parsed`);

          results.push({
            videoUrl: video.platformVideoId,
            videoId: video.videoId,
            channelName: video.channelName,
            transcriptionFound: transcriptionData && transcriptionData.length > 0,
            success: true
          });

        } catch (videoError) {
          const errorMessage = videoError instanceof Error ? videoError.message : String(videoError);
          console.error(`Error processing video ${video.platformVideoId}:`, errorMessage);
          totalErrors++;
          errors.push({
            videoUrl: video.platformVideoId,
            videoId: video.videoId,
            error: errorMessage
          });
        }
      }

      console.log(`TikTok transcriptions import completed. Processed: ${totalProcessed}, Errors: ${totalErrors}`);

      // Complete import flow tracking
      completeImportFlow(flowId, 
        `TikTok transcriptions import completed. Processed ${totalProcessed} transcriptions from ${unparsedVideos.length} videos.`,
        { processed: totalProcessed + totalErrors, errors: totalErrors, success: totalProcessed }
      );

      res.json({
        message: `TikTok transcriptions import completed. Processed ${totalProcessed} transcriptions from ${unparsedVideos.length} videos.`,
        totalTranscriptions: totalProcessed,
        totalErrors: totalErrors,
        videosProcessed: unparsedVideos.length,
        results: results,
        errors: errors
      });

    } catch (error: any) {
      console.error("Error in TikTok transcriptions import:", error);
      
      // Fail import flow tracking
      const flowId = Array.from(importFlows.values()).find(f => f.type === 'tiktok-transcriptions' && f.status === 'running')?.id;
      if (flowId) {
        failImportFlow(flowId, error.message || "TikTok transcriptions import failed");
      }

      res.status(500).json({ 
        error: error.message || "Failed to import TikTok transcriptions",
        message: "TikTok transcriptions import failed"
      });
    } finally {
      // Always release the lock
      tiktokTranscriptionsImportLock = false;
      console.log("TikTok transcriptions import lock released");
    }
  });

  // Stop TikTok Transcriptions Import Flow
  app.post("/api/tiktok/transcriptions/stop-import", isAuthenticated, async (req, res) => {
    try {
      // Reset the import lock
      tiktokTranscriptionsImportLock = false;
      console.log("TikTok transcriptions import stopped and lock released");
      
      res.json({
        message: "TikTok transcriptions import flow stopped successfully",
        status: "stopped"
      });
    } catch (error: any) {
      console.error("Error stopping TikTok transcriptions import:", error);
      res.status(500).json({ 
        error: error.message || "Failed to stop TikTok transcriptions import",
        message: "Failed to stop TikTok transcriptions import"
      });
    }
  });

  // TikTok config routes
  app.get("/api/tiktok/config", async (req, res) => {
    try {
      const config = await storage.getTikTokConfigs();
      res.json(config);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch TikTok config" });
    }
  });

  app.post("/api/tiktok/config", async (req, res) => {
    try {
      const configData = insertTiktokConfigSchema.parse(req.body);
      const config = await storage.createTikTokConfig(configData);
      res.status(201).json(config);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create TikTok config" });
    }
  });

  app.delete("/api/tiktok/config/:searchTerms", async (req, res) => {
    try {
      const { searchTerms } = req.params;
      await storage.deleteTikTokConfig(decodeURIComponent(searchTerms));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete TikTok config" });
    }
  });

  app.post("/api/tiktok/videos", async (req, res) => {
    try {
      const videoData = insertTiktokVideosSchema.parse(req.body);
      const video = await storage.createTikTokVideo(videoData);
      res.status(201).json(video);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create TikTok video" });
    }
  });

  // Global lock for TikTok import to prevent concurrent executions
  let tiktokImportLock = false;

  // TikTok import endpoint (no auth required - accessible to scheduler)
  app.post("/api/tiktok/import", async (req, res) => {
    req.setTimeout(300000); // 5 minutes timeout for all profiles
    
    // Check if import is already running
    if (tiktokImportLock) {
      return res.status(429).json({
        error: "TikTok import is already in progress. Please wait for it to complete.",
        message: "Import already running"
      });
    }

    tiktokImportLock = true;
    
    try {
      console.log("Starting TikTok video import process...");
      
      // Step 1: Query tiktok_config for profiles to scrape
      const tiktokConfigs = await storage.getTikTokConfigs();
      const enabledConfigs = tiktokConfigs; // Use all configs since there's no retrieve column
      
      if (enabledConfigs.length === 0) {
        return res.json({
          message: "No TikTok profiles enabled for retrieval",
          totalVideos: 0,
          totalErrors: 0,
          profilesProcessed: 0,
          results: [],
          errors: []
        });
      }

      console.log(`Found ${enabledConfigs.length} enabled TikTok configurations`);

      // Start import flow tracking
      const flowId = await startImportFlow('tiktok-videos', enabledConfigs.length);
      
      let totalProcessed = 0;
      let totalErrors = 0;
      const results = [];
      const errors = [];

      // Process profiles one by one
      for (let i = 0; i < enabledConfigs.length; i++) { // Process all configured profiles
        const config = enabledConfigs[i];
        
        // Update import flow progress
        updateImportFlow(flowId, {
          progress: { current: i, total: enabledConfigs.length, percentage: Math.round((i / enabledConfigs.length) * 100) },
          currentItem: `TikTok Profile: ${config.searchTerms}`,
          stats: { processed: totalProcessed, errors: totalErrors, success: totalProcessed }
        });
        
        try {
          console.log(`Processing TikTok profile ${i + 1}/${enabledConfigs.length}: ${config.searchTerms}`);
          
          // Check how many unparsed videos this specific profile has
          const unparsedCountForProfile = await storage.getUnparsedTikTokVideosCountByProfile(config.searchTerms || "");
          
          if (unparsedCountForProfile >= 50) {
            console.log(`Skipping ${config.searchTerms}: already has ${unparsedCountForProfile} unparsed videos (≥50 threshold)`);
            
            // Get total videos for this profile for reporting
            const totalVideosForProfile = await storage.getTikTokVideosByProfile(config.searchTerms || "");
            
            results.push({
              profileName: config.searchTerms || "Unknown Profile",
              searchTerms: config.searchTerms || "",
              totalVideosFound: 0,
              existingInDatabase: totalVideosForProfile.length,
              newVideosImported: 0,
              skippedDuplicates: 0,
              errors: 0,
              skippedReason: `Already has ${unparsedCountForProfile} unparsed videos (≥50 threshold)`
            });
            continue; // Skip this profile and move to the next one
          }
          
          console.log(`${config.searchTerms} has ${unparsedCountForProfile} unparsed videos (< 50), proceeding with import...`);
          
          // Check existing videos for this profile
          const existingVideos = await storage.getTikTokVideosByProfile(config.searchTerms || "");
          const existingVideoIds = new Set(existingVideos.map((v: any) => v.videoId));

          // Step 2: Start Apify TikTok scraper
          const apifyResponse = await fetch("https://api.apify.com/v2/acts/OtzYfK1ndEGdwWFKQ/runs", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${process.env.APIFY_API_TOKEN}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              excludePinnedPosts: false,
              profiles: [config.searchTerms || ""],
              proxyCountryCode: "None",
              resultsPerPage: 100,
              shouldDownloadAvatars: false,
              shouldDownloadCovers: false,
              shouldDownloadMusicCovers: false,
              shouldDownloadSlideshowImages: false,
              shouldDownloadSubtitles: false,
              shouldDownloadVideos: false
            })
          });

          if (!apifyResponse.ok) {
            throw new Error(`Apify API returned ${apifyResponse.status} for ${config.searchTerms}`);
          }

          const runData = await apifyResponse.json();
          console.log(`Started Apify run ${runData.data.id} for ${config.searchTerms}`);

          // Step 3: Wait for completion (with timeout and polling)
          let status = "RUNNING";
          let attempts = 0;
          const maxAttempts = 10; // 5 minutes maximum wait
          
          while (status === "RUNNING" && attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 30000)); // Wait 30 seconds
            
            const statusResponse = await fetch(`https://api.apify.com/v2/actor-runs/${runData.data.id}`, {
              headers: {
                "Authorization": `Bearer ${process.env.APIFY_API_TOKEN}`
              }
            });
            
            if (statusResponse.ok) {
              const statusData = await statusResponse.json();
              status = statusData.data.status;
              console.log(`Run status for ${config.searchTerms}: ${status}`);
            }
            attempts++;
          }

          if (status !== "SUCCEEDED") {
            throw new Error(`Apify run did not complete successfully. Status: ${status}`);
          }

          // Step 4: Fetch results from dataset
          const datasetResponse = await fetch(`https://api.apify.com/v2/datasets/${runData.data.defaultDatasetId}/items?format=json&limit=100&type=clean`, {
            headers: {
              "Authorization": `Bearer ${process.env.APIFY_API_TOKEN}`
            }
          });

          if (!datasetResponse.ok) {
            throw new Error(`Failed to fetch dataset for ${config.searchTerms}`);
          }

          const videos = await datasetResponse.json();
          console.log(`Found ${videos.length} videos for ${config.searchTerms}, ${existingVideos.length} already in database`);

          // Step 5: Insert new videos into database
          let profileProcessed = 0;
          let profileSkipped = 0;
          let profileErrors = 0;

          for (const video of videos) {
            try {
              const videoId = video.id;
              
              if (existingVideoIds.has(videoId)) {
                profileSkipped++;
                continue;
              }

              // Extract channel name from URL
              const channelName = config.searchTerms || "";
              
              // Map TikTok upload date from API response with robust parsing
              const raw = video.createTime ?? video.create_time ?? video.createTimeISO ?? video.create_time_iso ?? video.uploadDate;
              let uploadDate: Date | null = null;
              if (raw !== undefined && raw !== null) {
                if (typeof raw === 'number') {
                  uploadDate = new Date(raw < 1e12 ? raw * 1000 : raw);
                } else if (/^\d+$/.test(String(raw))) {
                  const n = Number(raw);
                  uploadDate = new Date(n < 1e12 ? n * 1000 : n);
                } else {
                  uploadDate = new Date(String(raw));
                }
                if (isNaN(uploadDate.getTime())) {
                  uploadDate = null;
                }
              }

              const tiktokVideo = {
                videoId: videoId,
                platformVideoId: videoId, // Use video ID for platform video ID
                imgUrl: video.videoMeta?.coverUrl || '',
                channelName: channelName,
                parsed: false,
                uploadDate: uploadDate,
              };

              await storage.createTikTokVideo(tiktokVideo);
              profileProcessed++;
            } catch (videoError: any) {
              console.error(`Error processing video for ${config.searchTerms}:`, videoError.message);
              profileErrors++;
            }
          }

          totalProcessed += profileProcessed;
          totalErrors += profileErrors;
          
          results.push({
            profileName: config.searchTerms || "Unknown Profile",
            searchTerms: config.searchTerms || "",
            totalVideosFound: videos.length,
            existingInDatabase: existingVideos.length,
            newVideosImported: profileProcessed,
            skippedDuplicates: profileSkipped,
            errors: profileErrors
          });

        } catch (profileError) {
          const errorMessage = profileError instanceof Error ? profileError.message : String(profileError);
          console.error(`Error processing profile ${config.searchTerms}:`, errorMessage);
          totalErrors++;
          errors.push({
            profileName: config.searchTerms || "Unknown Profile",
            error: errorMessage
          });
        }
      }

      console.log(`TikTok import completed. Processed: ${totalProcessed}, Errors: ${totalErrors}`);

      // Complete import flow tracking
      completeImportFlow(flowId, 
        `TikTok import completed. Processed ${totalProcessed} videos from ${enabledConfigs.length} profiles.`,
        { processed: totalProcessed + totalErrors, errors: totalErrors, success: totalProcessed }
      );

      res.json({
        message: `TikTok import completed. Processed ${totalProcessed} videos from ${enabledConfigs.length} profiles.`,
        totalVideos: totalProcessed,
        totalErrors: totalErrors,
        profilesProcessed: enabledConfigs.length,
        results: results,
        errors: errors
      });

    } catch (error: any) {
      console.error("Error in TikTok import:", error);
      
      // Fail import flow tracking
      const flowId = Array.from(importFlows.values()).find(f => f.type === 'tiktok-videos' && f.status === 'running')?.id;
      if (flowId) {
        failImportFlow(flowId, error.message || "TikTok import failed");
      }

      res.status(500).json({ 
        error: error.message || "Failed to import TikTok videos",
        message: "TikTok import failed"
      });
    } finally {
      // Always release the lock
      tiktokImportLock = false;
      console.log("TikTok import lock released");
    }
  });

  // YouTube routes
  app.get("/api/youtube/videos", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const search = req.query.search as string;
      const parsed = req.query.parsed as string;
      
      console.log("YouTube videos API called with:", {
        limit, offset, search, parsed, 
        queryParams: req.query
      });
      
      const result = await storage.getYouTubeVideos(limit, offset, search, parsed);
      
      console.log("Query result:", {
        totalVideos: result.total,
        videosReturned: result.videos.length,
        firstVideoId: result.videos[0]?.videoId,
        firstVideoParsed: result.videos[0]?.parsed
      });
      
      res.json(result);
    } catch (error) {
      console.error("YouTube videos API error:", error);
      res.status(500).json({ error: "Failed to fetch YouTube videos" });
    }
  });

  app.get("/api/youtube/transcriptions", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const search = req.query.search as string;
      const mediaType = req.query.mediaType as string;
      const parsed = req.query.parsed as string;
      
      const result = await storage.getYouTubeTranscriptions(limit, offset, search, mediaType, parsed);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch YouTube transcriptions" });
    }
  });

  app.post("/api/youtube/transcriptions/:videoId/summarize", async (req, res) => {
    try {
      const { videoId } = req.params;
      
      // Get the current transcription
      const [currentTranscription] = await db.select().from(youtubeTranscriptionsAlt).where(eq(youtubeTranscriptionsAlt.videoId, videoId));
      
      if (!currentTranscription) {
        return res.status(404).json({ error: "Transcription not found" });
      }

      if (!currentTranscription.transcript) {
        return res.status(400).json({ error: "No transcription text available to summarize" });
      }

      // Generate summary using Gemini
      const summary = await summarizeTranscription(currentTranscription.transcript);
      
      // Update the transcription with the summary
      const updatedTranscription = await storage.updateYouTubeTranscription(videoId, { summary });
      
      res.json({ 
        videoId, 
        summary: updatedTranscription.summary,
        message: "Summary generated successfully" 
      });
    } catch (error: any) {
      console.error("Error generating summary:", error);
      res.status(500).json({ error: error.message || "Failed to generate summary" });
    }
  });

  // Debug RSS service response
  app.get("/api/podcasts/debug-rss/:configId?", async (req, res) => {
    try {
      const configId = req.params.configId;
      let testConfig;
      
      if (configId) {
        const configs = await storage.getPodcastsConfigs();
        testConfig = configs.find(c => c.name === configId);
        if (!testConfig) {
          return res.status(404).json({ error: "Config not found" });
        }
      } else {
        // Use first available config for testing
        const configs = await storage.getPodcastsConfigs();
        testConfig = configs[0];
      }
      
      if (!testConfig) {
        return res.json({ error: "No podcast configs available" });
      }

      console.log(`Testing RSS service with: ${testConfig.name} (${testConfig.url})`);
      
      const parsedRss = await fetchAndParseRSS(testConfig.url);
      const rssData = transformRSS(parsedRss);

      res.json({
        config: testConfig,
        status: 200,
        dataStructure: {
          topLevelKeys: Object.keys(rssData),
          hasData: !!rssData.data,
          hasItems: !!rssData.items,
          hasFeed: !!rssData.feed,
          dataKeys: rssData.data ? Object.keys(rssData.data) : null,
          itemsCount: rssData.items ? (Array.isArray(rssData.items) ? rssData.items.length : 'not array') : null,
          feedKeys: rssData.feed ? Object.keys(rssData.feed) : null
        },
        sampleEpisode: rssData.items?.[0] || rssData.data?.items?.[0] || rssData.feed?.items?.[0]
      });

    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // YouTube video import functionality (no auth required - accessible to scheduler)
  app.post("/api/youtube/import", async (req, res) => {
    // Set timeout for the entire operation
    req.setTimeout(180000); // 3 minutes
    
    // Declare variables outside try block for scope access
    let flowId: string | undefined;
    let totalProcessed = 0;
    let totalErrors = 0;
    let channelsToProcess = 0;
    
    try {
      console.log("Starting YouTube video import process...");
      
      // Step 1: Query youtube_config for channels to scrape
      const youtubeConfigs = await storage.getYouTubeConfigs();
      const enabledConfigs = youtubeConfigs.filter(config => config.retrieve);
      
      if (enabledConfigs.length === 0) {
        return res.json({
          message: "No YouTube channels enabled for retrieval",
          totalVideos: 0,
          totalErrors: 0,
          channelsProcessed: 0,
          results: [],
          errors: []
        });
      }

      console.log(`Found ${enabledConfigs.length} enabled YouTube configurations`);

      // Start import flow tracking for YouTube videos
      channelsToProcess = enabledConfigs.length; // Process all enabled channels
      flowId = await startImportFlow('youtube', channelsToProcess);
      
      const results = [];
      const errors = [];

      // Process channels one by one with timeout per channel
      for (let i = 0; i < channelsToProcess; i++) {
        const config = enabledConfigs[i];
        try {
          console.log(`Processing YouTube channel: ${config.searchTerms}`);
          
          // Update import flow progress
          updateImportFlow(flowId, {
            progress: { current: i, total: channelsToProcess, percentage: Math.round((i / channelsToProcess) * 100) },
            currentItem: `YouTube: ${config.searchTerms}`,
            stats: { processed: totalProcessed, errors: totalErrors, success: totalProcessed }
          });
          
          // Check existing videos for this channel
          const existingVideos = await storage.getYouTubeVideosByChannel(config.searchTerms || "");
          const existingVideoIds = new Set(existingVideos.map((v: any) => v.videoId));

          // Step 3: Start Apify scraper
          const apifyResponse = await fetch("https://api.apify.com/v2/acts/apidojo~youtube-scraper/runs", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${process.env.APIFY_API_TOKEN}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              customMapFunction: "(object) => { return {...object} }",
              duration: "all",
              features: "all",
              getTrending: false,
              includeShorts: false,
              maxItems: 20, // Reduced from 50 to speed up processing
              sort: "r",
              startUrls: [config.searchTerms || ""]
            })
          });

          if (!apifyResponse.ok) {
            throw new Error(`Apify API returned ${apifyResponse.status} for ${config.searchTerms}`);
          }

          const runData = await apifyResponse.json();
          console.log(`Started Apify run ${runData.data.id} for ${config.searchTerms}`);

          // Step 4: Wait for completion and fetch results with very short timeout
          let attempts = 0;
          let maxAttempts = 6; // 1 minute with 10-second intervals
          let datasetId = null;

          while (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10 seconds
            
            const statusResponse = await fetch(`https://api.apify.com/v2/actor-runs/${runData.data.id}`, {
              headers: {
                "Authorization": `Bearer ${process.env.APIFY_API_TOKEN}`
              }
            });

            const statusData = await statusResponse.json();
            console.log(`Run status for ${config.searchTerms}: ${statusData.data.status}`);

            if (statusData.data.status === "SUCCEEDED") {
              datasetId = statusData.data.defaultDatasetId;
              break;
            } else if (statusData.data.status === "FAILED") {
              throw new Error(`Apify run failed for ${config.searchTerms}`);
            }

            attempts++;
          }

          if (!datasetId) {
            console.log(`Apify run timed out after 1 minute for ${config.searchTerms}, skipping...`);
            errors.push({
              channelName: config.searchTerms || "Unknown Channel",
              error: "Apify scraping timed out after 1 minute"
            });
            totalErrors++;
            continue; // Skip this channel and continue with next
          }

          // Step 5: Fetch scraped data with timeout
          const dataResponse = await fetch(`https://api.apify.com/v2/datasets/${datasetId}/items?format=json&clean=true&limit=50`, {
            headers: {
              "Authorization": `Bearer ${process.env.APIFY_API_TOKEN}`
            }
          });

          if (!dataResponse.ok) {
            throw new Error(`Failed to fetch dataset for ${config.searchTerms}`);
          }

          const videos = await dataResponse.json();
          console.log(`Found ${videos.length} videos for ${config.searchTerms}, ${existingVideos.length} already in database`);
          
          // DEBUG: Log structure of first video to see available fields
          if (videos.length > 0) {
            console.log(`DEBUG - First video structure for ${config.searchTerms}:`);
            console.log(JSON.stringify(videos[0], null, 2));
            console.log(`DEBUG - Available fields: ${Object.keys(videos[0]).join(', ')}`);
          }

          let channelProcessed = 0;
          let channelSkipped = 0;
          let channelErrors = 0;

          // Step 6: Process each video
          for (const video of videos) {
            try {
              if (!video.id || !video.url) {
                console.log(`Skipping video with missing ID or URL`);
                channelErrors++;
                continue;
              }

              // Check if video already exists in our current set or database
              if (existingVideoIds.has(video.id)) {
                channelSkipped++;
                continue;
              }

              // Double-check by querying database directly to prevent duplicates
              const existingVideo = await storage.getYouTubeVideo(video.id);
              if (existingVideo) {
                channelSkipped++;
                existingVideoIds.add(video.id); // Add to our tracking set
                continue;
              }

              // Insert new video with publishDate as createdAt
              const createdAt = video.publishDate ? new Date(video.publishDate) : new Date();
              
              // Insert new video with publishDate and author from config
              await storage.createYouTubeVideo({
                videoId: video.id,
                url: video.url,
                parsed: false,
                createdAt: createdAt,
                author: config.author || null
              });

              console.log(`Imported video: ${video.id} from ${config.searchTerms}${video.publishDate ? ` (published: ${video.publishDate})` : ' (no publishDate, using current time)'}`);
              existingVideoIds.add(video.id); // Add to our tracking set
              channelProcessed++;
            } catch (videoError: any) {
              console.error(`Error processing video for ${config.searchTerms}:`, videoError.message);
              channelErrors++;
            }
          }

          totalProcessed += channelProcessed;
          totalErrors += channelErrors;
          
          results.push({
            channelName: config.searchTerms || "Unknown Channel",
            topic: config.topic || "N/A",
            totalVideosFound: videos.length,
            existingInDatabase: existingVideos.length,
            newVideosImported: channelProcessed,
            skippedDuplicates: channelSkipped,
            errors: channelErrors
          });

        } catch (channelError) {
          const errorMessage = channelError instanceof Error ? channelError.message : String(channelError);
          console.error(`Error processing channel ${config.searchTerms}:`, errorMessage);
          totalErrors++;
          errors.push({
            channelName: config.searchTerms || "Unknown Channel",
            error: errorMessage
          });
        }
      }

      console.log(`YouTube import completed. Processed: ${totalProcessed}, Errors: ${totalErrors}`);

      // Complete import flow tracking
      completeImportFlow(flowId, 
        `YouTube import completed. ${totalProcessed} videos processed from ${channelsToProcess} channels.`,
        { processed: totalProcessed, errors: totalErrors, success: totalProcessed }
      );

      res.json({
        message: `YouTube import completed. Processed ${totalProcessed} videos from ${channelsToProcess} channels.`,
        totalVideos: totalProcessed,
        totalErrors: totalErrors,
        channelsProcessed: channelsToProcess,
        results: results,
        errors: errors
      });

    } catch (error: any) {
      console.error("Error in YouTube import:", error);
      
      // Complete import flow with error
      if (flowId) {
        completeImportFlow(flowId, 
          `YouTube import failed: ${error.message || 'Unknown error'}`,
          { processed: totalProcessed, errors: totalErrors + 1, success: totalProcessed }
        );
      }
      
      res.status(500).json({ 
        error: error.message || "Failed to import YouTube videos",
        message: "YouTube import failed"
      });
    }
  });

  // Add import lock mechanism to prevent concurrent imports
  let isTranscriptionImportRunning = false;

  // YouTube transcription import functionality
  app.post("/api/youtube/transcriptions/import", async (req, res) => {
    // Check if import is already running
    if (isTranscriptionImportRunning) {
      return res.status(409).json({
        message: "Transcription import is already running. Please wait for it to complete.",
        totalTranscriptions: 0,
        totalErrors: 0,
        videosProcessed: 0,
        results: [],
        errors: [{ videoUrl: "System", videoId: "", error: "Import already in progress" }]
      });
    }

    // Set lock
    isTranscriptionImportRunning = true;
    
    req.setTimeout(300000); // 5 minutes timeout
    
    let totalProcessed = 0;
    let totalErrors = 0;
    const results = [];
    const errors = [];
    
    try {
      console.log("Starting YouTube transcription import process...");
      
      // Step 1: Get unparsed YouTube videos
      const unparsedVideos = await storage.getUnparsedYouTubeVideos(); // Process all unparsed videos
      
      if (unparsedVideos.length === 0) {
        isTranscriptionImportRunning = false; // Release lock early if no work to do
        return res.json({
          message: "No unparsed YouTube videos found",
          totalTranscriptions: 0,
          totalErrors: 0,
          videosProcessed: 0,
          results: [],
          errors: []
        });
      }

      console.log(`Found ${unparsedVideos.length} unparsed YouTube videos`);

      // Start import flow tracking
      const flowId = await startImportFlow('youtube', unparsedVideos.length);

      // Step 2: Process each video for transcription with better error handling
      for (let i = 0; i < unparsedVideos.length; i++) {
        const video = unparsedVideos[i];
        console.log(`Processing video ${i + 1}/${unparsedVideos.length}: ${video.url}`);
        
        // Update import flow progress
        updateImportFlow(flowId, {
          progress: { current: i, total: unparsedVideos.length, percentage: Math.round((i / unparsedVideos.length) * 100) },
          currentItem: `YouTube: ${video.url}`,
          stats: { processed: totalProcessed, errors: totalErrors, success: totalProcessed }
        });
        
        try {
          console.log(`Processing transcription for video: ${video.url}`);
          
          // Step 3: Call Apify transcript scraper
          const apifyResponse = await fetch("https://api.apify.com/v2/acts/xXOR6XE5SNC1QD138/runs", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${process.env.APIFY_API_TOKEN}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              best_effort: false,
              video_url: video.url
            })
          });

          if (!apifyResponse.ok) {
            throw new Error(`Apify API error: ${apifyResponse.status} ${apifyResponse.statusText}`);
          }

          const runData = await apifyResponse.json();
          console.log(`Started Apify transcription run ${runData.data.id} for ${video.url}`);

          // Step 4: Wait for completion with reduced timeout
          let attempts = 0;
          let maxAttempts = 8; // 80 seconds with 10-second intervals (reduced from 2 minutes)
          let datasetId = null;

          while (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10 seconds
            
            const statusResponse = await fetch(`https://api.apify.com/v2/actor-runs/${runData.data.id}`, {
              headers: {
                "Authorization": `Bearer ${process.env.APIFY_API_TOKEN}`
              }
            });

            const statusData = await statusResponse.json();
            console.log(`Transcription run status for ${video.url}: ${statusData.data.status}`);

            if (statusData.data.status === "SUCCEEDED") {
              datasetId = statusData.data.defaultDatasetId;
              break;
            } else if (statusData.data.status === "FAILED") {
              throw new Error(`Apify transcription run failed for ${video.url}`);
            }

            attempts++;
          }

          if (!datasetId) {
            console.log(`Apify transcription run timed out for ${video.url}, skipping...`);
            errors.push({
              videoUrl: video.url,
              videoId: video.videoId,
              error: "Apify transcription scraping timed out after 80 seconds"
            });
            totalErrors++;
            continue;
          }

          // Step 5: Fetch transcription data
          const dataResponse = await fetch(`https://api.apify.com/v2/datasets/${datasetId}/items?format=json&clean=true&limit=1`, {
            headers: {
              "Authorization": `Bearer ${process.env.APIFY_API_TOKEN}`
            }
          });

          if (!dataResponse.ok) {
            throw new Error(`Failed to fetch transcription data: ${dataResponse.status} ${dataResponse.statusText}`);
          }

          const transcriptData = await dataResponse.json();
          console.log(`Received ${transcriptData.length} transcription items for ${video.url}`);

          if (transcriptData.length > 0 && transcriptData[0].text && video.url) {
            // Step 6: Insert transcription into database
            const transcriptionData = {
              videoId: video.url,
              transcript: transcriptData[0].text,
              channelName: video.author,
              uploadDate: video.createdAt,
            };

            await storage.insertYouTubeTranscription(transcriptionData);

            // Only mark video as parsed if transcription was successfully stored
            await storage.updateYouTubeVideo(video.videoId, { parsed: true });

            results.push({
              videoUrl: video.url,
              videoId: video.url,
              transcriptionLength: transcriptData[0].text.length,
              status: "success"
            });

            totalProcessed++;
            console.log(`Successfully processed transcription for ${video.url}`);
          } else {
            // DO NOT mark as parsed if no transcription found - leave it as false so it can be retried
            errors.push({
              videoUrl: video.url,
              videoId: video.videoId,
              error: "No transcription text found in API response"
            });
            totalErrors++;
            console.log(`No transcription found for ${video.url} - keeping parsed=false for retry`);
          }

        } catch (error) {
          console.error(`Error processing transcription for ${video.url}:`, error);
          // DO NOT mark as parsed if there was an error - leave it as false so it can be retried
          errors.push({
            videoUrl: video.url,
            videoId: video.videoId,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
          totalErrors++;
          console.log(`Error processing ${video.url} - keeping parsed=false for retry`);
          
          // Add small delay before next video to prevent overwhelming the server
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
        
        // Add delay between all videos to prevent server overload
        if (i < unparsedVideos.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      console.log(`YouTube transcription import completed. Processed: ${totalProcessed}, Errors: ${totalErrors}`);

      // Complete import flow tracking
      completeImportFlow(flowId, 
        `YouTube transcription import completed. Processed ${totalProcessed} transcriptions from ${unparsedVideos.length} videos.`,
        { processed: totalProcessed + totalErrors, errors: totalErrors, success: totalProcessed }
      );

      res.json({
        message: "YouTube transcription import completed",
        totalTranscriptions: totalProcessed,
        totalErrors: totalErrors,
        videosProcessed: unparsedVideos.length,
        results: results,
        errors: errors
      });

    } catch (error) {
      console.error("YouTube transcription import error:", error);
      
      // Fail import flow tracking
      const flowId = Array.from(importFlows.values()).find(f => f.type === 'youtube' && f.status === 'running')?.id;
      if (flowId) {
        failImportFlow(flowId, error instanceof Error ? error.message : "YouTube transcription import failed");
      }
      
      // Ensure we always return results even if the process crashes
      res.status(500).json({ 
        message: "Transcription import failed", 
        error: error instanceof Error ? error.message : 'Unknown error',
        totalTranscriptions: totalProcessed,
        totalErrors: totalErrors + 1,
        videosProcessed: results.length + errors.length,
        results: results,
        errors: [...errors, { videoUrl: "System Error", videoId: "", error: error instanceof Error ? error.message : 'Unknown error' }]
      });
    } finally {
      // Always release the lock
      isTranscriptionImportRunning = false;
      console.log("Transcription import lock released");
    }
  });

  // RSS-to-JSON helper functions
  const parserOptions = {
    explicitArray: false,
    mergeAttrs: true,
    normalizeTags: true,
    tagNameProcessors: [xml2js.processors.stripPrefix]
  };

  async function fetchAndParseRSS(url: string) {
    try {
      console.log(`Fetching RSS feed from: ${url}`);
      const response = await axios.get(url, {
        headers: {
          "User-Agent": "RSS-to-JSON-WebService/1.0",
        },
        timeout: 10000, // 10 seconds
      });
      const xmlData = response.data;
      console.log("Parsing XML data...");
      const parser = new xml2js.Parser(parserOptions);
      const result = await parser.parseStringPromise(xmlData);
      return result;
    } catch (error: any) {
      console.error(
        `Error fetching or parsing RSS feed from ${url}:`,
        error.message,
      );
      if (error.response) {
        console.error("Status:", error.response.status);
      }
      const err: any = new Error(
        `Failed to fetch or parse RSS feed: ${error.message}`,
      );
      err.statusCode = error.response ? error.response.status : 500;
      if (error.code === "ECONNABORTED") {
        err.message = "Failed to fetch RSS feed: Request timed out.";
        err.statusCode = 504; // Gateway Timeout
      }
      throw err;
    }
  }

  function transformRSS(parsedRss: any): any {
    try {
      // Handle different RSS/Atom feed structures
      let feed: any = {};
      let items: any[] = [];

      // Check for RSS 2.0
      if (parsedRss.rss && parsedRss.rss.channel) {
        const channel = parsedRss.rss.channel;
        feed = {
          title: channel.title || '',
          description: channel.description || '',
          link: channel.link || '',
          author: channel['itunes:author'] || channel.author || channel.creator || '',
          image: channel.image?.url || channel['itunes:image']?.href || ''
        };
        items = Array.isArray(channel.item) ? channel.item : (channel.item ? [channel.item] : []);
      }
      // Check for Atom feed
      else if (parsedRss.feed) {
        const atomFeed = parsedRss.feed;
        feed = {
          title: atomFeed.title || '',
          description: atomFeed.subtitle || atomFeed.description || '',
          link: atomFeed.link?.href || atomFeed.link || '',
          author: atomFeed.author?.name || atomFeed.author || '',
          image: atomFeed.icon || atomFeed.logo || ''
        };
        items = Array.isArray(atomFeed.entry) ? atomFeed.entry : (atomFeed.entry ? [atomFeed.entry] : []);
      }

      // Transform items to a consistent structure
      const transformedItems = items.map((item: any) => {
        return {
          guid: item.guid?._ || item.guid || item.id || '',
          title: item.title || '',
          link: item.link?.href || item.link || '',
          pubDate: item.pubDate || item.published || item.updated || '',
          description: item.description || item.summary || '',
          contentEncoded: item['content:encoded'] || item.content || '',
          author: item.author?.name || item.author || item.creator || item['dc:creator'] || '',
          category: item.category || '',
          enclosure: item.enclosure || null,
          'itunes:duration': item['itunes:duration'] || '',
          'itunes:image': item['itunes:image']?.href || ''
        };
      });

      return {
        data: {
          ...feed,
          items: transformedItems
        }
      };
    } catch (error: any) {
      console.error('Error transforming RSS:', error.message);
      throw new Error(`Failed to transform RSS data: ${error.message}`);
    }
  }

  // Helper function to strip HTML tags from text
  function stripHtmlTags(html: string | null | undefined): string | null {
    if (!html) return null;
    
    // Remove HTML tags
    let text = html.replace(/<[^>]*>/g, '');
    
    // Decode common HTML entities
    text = text
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#039;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/&hellip;/g, '...')
      .replace(/&mdash;/g, '—')
      .replace(/&ndash;/g, '–')
      .replace(/&#(\d+);/g, (match, dec) => String.fromCharCode(dec));
    
    // Clean up whitespace
    text = text
      .replace(/\s+/g, ' ')  // Replace multiple spaces with single space
      .trim();
    
    return text || null;
  }

  // RSS-to-JSON API endpoint
  app.get("/api/rss-to-json", async (req, res) => {
    const feedUrl = req.query.url as string;
    if (!feedUrl) {
      return res.status(400).json({ error: "Missing `url` query parameter." });
    }
    try {
      // Validate URL (basic check)
      new URL(feedUrl); // This will throw an error if the URL is malformed
    } catch (e) {
      return res.status(400).json({ error: "Invalid `url` query parameter." });
    }
    console.log(`Processing request for RSS feed: ${feedUrl}`);
    try {
      const parsedRss = await fetchAndParseRSS(feedUrl);
      const jsonData = transformRSS(parsedRss);
      res.json(jsonData);
    } catch (error: any) {
      console.error(`Error processing feed ${feedUrl}:`, error.message);
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        error: "Failed to process RSS feed.",
        details: error.message,
        sourceUrl: feedUrl,
      });
    }
  });

  // Podcast import functionality
  app.post("/api/podcasts/import", async (req, res) => {
    try {
      const debugMode = req.body.debug === true;
      console.log(`Starting podcast import process... (Debug mode: ${debugMode})`);
      
      // Step 1: Query podcasts_config for RSS URLs
      const podcastConfigs = await storage.getPodcastsConfigs();
      
      if (podcastConfigs.length === 0) {
        return res.json({
          message: "No podcast RSS feeds configured",
          processed: 0,
          errors: []
        });
      }

      console.log(`Found ${podcastConfigs.length} podcast configurations`);

      // Start import flow tracking
      const flowId = await startImportFlow(debugMode ? 'podcasts-debug' : 'podcasts', podcastConfigs.length);
      
      let totalProcessed = 0;
      let totalErrors = 0;
      const results = [];
      const errors = [];

      // Step 2: Process each RSS feed
      for (let i = 0; i < podcastConfigs.length; i++) {
        const config = podcastConfigs[i];
        
        // Update import flow progress
        updateImportFlow(flowId, {
          progress: { current: i, total: podcastConfigs.length, percentage: Math.round((i / podcastConfigs.length) * 100) },
          currentItem: `Podcast RSS: ${config.name}`,
          stats: { processed: totalProcessed, errors: totalErrors, success: totalProcessed }
        });
        
        try {
          console.log(`Processing RSS feed ${i + 1}/${podcastConfigs.length}: ${config.name} (${config.url})`);
          
          // Step 3: Fetch RSS data using internal RSS-to-JSON service
          const parsedRss = await fetchAndParseRSS(config.url);
          const rssData = transformRSS(parsedRss);
          
          console.log(`RSS data structure for ${config.name}:`, JSON.stringify(rssData, null, 2).substring(0, 1000));
          
          // Try different possible data structures
          let items = [];
          if (rssData.data && rssData.data.items && Array.isArray(rssData.data.items)) {
            items = rssData.data.items;
          } else if (rssData.items && Array.isArray(rssData.items)) {
            items = rssData.items;
          } else if (rssData.feed && rssData.feed.items && Array.isArray(rssData.feed.items)) {
            items = rssData.feed.items;
          } else if (Array.isArray(rssData)) {
            items = rssData;
          } else {
            throw new Error(`No items array found in RSS data for ${config.name}. Available keys: ${Object.keys(rssData).join(', ')}`);
          }

          if (items.length === 0) {
            console.log(`No episodes found in RSS data for ${config.name}`);
            continue;
          }

          console.log(`Found ${items.length} episodes for ${config.name}`);

          // Get all existing YouTube transcriptions to check for duplicates
          const existingTranscriptions = await storage.getYouTubeTranscriptions(10000, 0); // Get all transcriptions
          const existingGuids = new Set(existingTranscriptions.transcriptions.map(t => t.videoId));

          let feedProcessed = 0;
          let feedSkipped = 0;
          let feedErrors = 0;
          const debugSamples = [];

          console.log(`Feed "${config.name}" - Found ${items.length} episodes in RSS`);

          // Step 4: Process each episode from the feed
          for (const episode of items) {
            try {
              // Get feed-level data from the response
              const feedData = rssData.data || rssData.feed || rssData;
              
              const videoid = episode.guid || episode.id || episode.link || `${config.name}-${Date.now()}-${Math.random()}`;
              
              // Check if episode already exists (only if not in debug mode)
              if (!debugMode && existingGuids.has(videoid)) {
                feedSkipped++;
                continue;
              }

              // Log episode structure to identify transcript fields
              console.log(`Episode structure for ${episode.title}:`, Object.keys(episode));
              
              // Debug: Log content of potential transcript fields
              console.log(`contentEncoded length: ${episode.contentEncoded ? episode.contentEncoded.length : 'null'}`);
              console.log(`description length: ${episode.description ? episode.description.length : 'null'}`);
              console.log(`summary length: ${episode.summary ? episode.summary.length : 'null'}`);
              
              // Extract transcript from episode content fields
              // Use contentEncoded (the full episode content) as the primary transcript source
              const rawTranscript = episode.contentEncoded || 
                               episode.description || 
                               episode.content || 
                               episode.transcript ||
                               episode.transcription ||
                               null;
              
              // Clean HTML tags from transcript and summary
              const cleanedTranscript = stripHtmlTags(rawTranscript);
              const cleanedSummary = stripHtmlTags(episode.summary || episode.description || feedData.summary || feedData.description || '');

              const podcastEpisode = {
                videoId: videoid,
                title: episode.title || 'Untitled Episode',
                transcript: cleanedTranscript,
                channelName: feedData.author || feedData.creator || feedData['itunes:author'] || '',
                uploadDate: episode.pubDate ? new Date(episode.pubDate) : new Date(),
                summary: cleanedSummary,
                duration: null,
                viewCount: null,
                likeCount: null,
                commentCount: null,
                mediaType: 'Podcast'
              };

              if (cleanedTranscript) {
                console.log(`✓ Found transcript for "${episode.title}" (${cleanedTranscript.length} chars, cleaned from ${rawTranscript?.length || 0} chars)`);
              } else {
                console.log(`⚠ No transcript found for "${episode.title}"`);
              }

              // In debug mode, collect sample data instead of inserting
              if (debugMode) {
                if (debugSamples.length < 3) { // Collect first 3 episodes as samples
                  debugSamples.push({
                    videoId: podcastEpisode.videoId,
                    title: podcastEpisode.title,
                    rawFields: {
                      contentEncoded: episode.contentEncoded ? `${episode.contentEncoded.substring(0, 500)}...` : null,
                      description: episode.description ? `${episode.description.substring(0, 500)}...` : null,
                      summary: episode.summary ? `${episode.summary.substring(0, 500)}...` : null,
                      content: episode.content ? `${episode.content.substring(0, 500)}...` : null
                    },
                    cleanedFields: {
                      transcript: cleanedTranscript ? `${cleanedTranscript.substring(0, 500)}...` : null,
                      summary: cleanedSummary ? `${cleanedSummary.substring(0, 500)}...` : null
                    },
                    transcriptLength: {
                      raw: rawTranscript ? rawTranscript.length : 0,
                      cleaned: cleanedTranscript ? cleanedTranscript.length : 0
                    }
                  });
                }
                feedProcessed++;
              } else {
                console.log(`Processing NEW episode: ${podcastEpisode.title} from ${config.name}`);
                // Insert new episode into YouTube transcriptions table
                await storage.insertYouTubeTranscription(podcastEpisode);
                feedProcessed++;
              }
            } catch (episodeError: any) {
              console.error(`Error processing episode for ${config.name}:`, episodeError.message);
              feedErrors++;
            }
          }

          totalProcessed += feedProcessed;
          totalErrors += feedErrors;
          
          const resultItem: any = {
            feedName: config.name,
            feedTitle: config.name,
            feedUrl: config.url,
            totalEpisodesInRSS: items.length,
            existingInDatabase: existingTranscriptions.total,
            newEpisodesImported: feedProcessed,
            skippedDuplicates: feedSkipped,
            errors: feedErrors
          };
          
          // Add debug samples if in debug mode
          if (debugMode && debugSamples.length > 0) {
            resultItem.debugSamples = debugSamples;
          }
          
          results.push(resultItem);

        } catch (feedError: any) {
          console.error(`Error processing feed ${config.name}:`, feedError.message);
          totalErrors++;
          errors.push({
            feedName: config.name,
            feedUrl: config.url,
            error: feedError.message
          });
        }
      }

      console.log(`Podcast import completed. Processed: ${totalProcessed}, Errors: ${totalErrors}`);

      // Complete import flow tracking
      const completionMessage = debugMode 
        ? `DEBUG MODE: Analyzed ${totalProcessed} episodes from ${podcastConfigs.length} feeds (no database changes)` 
        : `Podcast import completed. Processed ${totalProcessed} episodes from ${podcastConfigs.length} feeds.`;
      
      completeImportFlow(flowId, 
        completionMessage,
        { processed: totalProcessed + totalErrors, errors: totalErrors, success: totalProcessed },
        debugMode ? { debugResults: results } : undefined
      );

      res.json({
        message: completionMessage,
        debugMode: debugMode,
        totalEpisodes: totalProcessed,
        totalErrors: totalErrors,
        feedsProcessed: podcastConfigs.length,
        results: results,
        errors: errors
      });

    } catch (error: any) {
      console.error("Error in podcast import:", error);
      
      // Fail import flow tracking
      const flowId = Array.from(importFlows.values()).find(f => f.type === 'podcasts' && f.status === 'running')?.id;
      if (flowId) {
        failImportFlow(flowId, error.message || "Podcast import failed");
      }

      res.status(500).json({ 
        error: error.message || "Failed to import podcasts",
        message: "Podcast import failed"
      });
    }
  });

  app.post("/api/youtube/transcriptions/summarize-all", async (req, res) => {
    // Set extended timeout for processing all videos
    req.setTimeout(900000); // 15 minutes timeout
    
    try {
      // Get all transcriptions without summaries that have transcription text
      const transcriptionsNeedingSummary = await db.select()
        .from(youtubeTranscriptionsAlt)
        .where(and(
          isNotNull(youtubeTranscriptionsAlt.transcript)
        ));

      // Filter out transcriptions that already have summaries
      const filteredTranscriptions = transcriptionsNeedingSummary.filter(t => !t.summary || t.summary.trim() === '');

      if (filteredTranscriptions.length === 0) {
        return res.json({ 
          message: "No transcriptions need summarizing",
          processed: 0,
          errors: []
        });
      }

      // Process all available transcriptions that need summarizing
      const transcriptionsToProcess = filteredTranscriptions;

      // Start import flow tracking for summarization
      const flowId = await startImportFlow('youtube-summarize', transcriptionsToProcess.length);

      const results = [];
      const errors = [];

      console.log(`Starting complete summarization for ${transcriptionsToProcess.length} transcriptions`);

      // Process each transcription with progress logging and monitoring
      for (let i = 0; i < transcriptionsToProcess.length; i++) {
        const transcription = transcriptionsToProcess[i];
        
        // Update import flow progress
        updateImportFlow(flowId, {
          progress: { current: i, total: transcriptionsToProcess.length, percentage: Math.round((i / transcriptionsToProcess.length) * 100) },
          currentItem: `YouTube Summarize: ${transcription.videoId}`,
          stats: { processed: results.length, errors: errors.length, success: results.length }
        });
        
        try {
          console.log(`Processing ${i + 1}/${transcriptionsToProcess.length}: ${transcription.videoId}`);
          const summary = await summarizeTranscription(transcription.transcript!);
          await storage.updateYouTubeTranscription(transcription.videoId!, { summary });
          results.push({ videoId: transcription.videoId, success: true });
          console.log(`✓ Completed ${transcription.videoId}: ${summary.substring(0, 50)}...`);
        } catch (error: any) {
          console.error(`✗ Error summarizing video ${transcription.videoId}:`, error);
          errors.push({ 
            videoId: transcription.videoId, 
            error: error.message || "Failed to generate summary" 
          });
        }
      }

      // Complete import flow tracking
      completeImportFlow(flowId, 
        `YouTube summarization completed. Successfully summarized ${results.length} of ${transcriptionsToProcess.length} transcriptions with ${errors.length} errors.`,
        { processed: transcriptionsToProcess.length, errors: errors.length, success: results.length }
      );

      res.json({
        message: `Summarization completed. Successfully processed ${results.length} of ${transcriptionsToProcess.length} transcriptions.`,
        processed: results.length,
        errors: errors,
        total: transcriptionsToProcess.length,
        successful: results.length,
        failed: errors.length
      });
    } catch (error: any) {
      console.error("Error in batch summarization:", error);
      
      // Fail import flow tracking if it exists
      const flowId = Array.from(importFlows.values()).find(f => f.type === 'youtube-summarize' && f.status === 'running')?.id;
      if (flowId) {
        failImportFlow(flowId, error.message || "YouTube summarization failed");
      }
      
      res.status(500).json({ error: error.message || "Failed to process batch summarization" });
    }
  });

  app.post("/api/youtube/videos", async (req, res) => {
    try {
      const videoData = insertYoutubeVideosSchema.parse(req.body);
      const video = await storage.createYouTubeVideo(videoData);
      res.status(201).json(video);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create YouTube video" });
    }
  });

  // YouTube config routes
  app.get("/api/youtube/config", async (req, res) => {
    try {
      const config = await storage.getYouTubeConfigs();
      res.json(config);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch YouTube config" });
    }
  });

  app.post("/api/youtube/config", async (req, res) => {
    try {
      const configData = insertYoutubeConfigSchema.parse(req.body);
      const config = await storage.createYouTubeConfig(configData);
      res.status(201).json(config);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create YouTube config" });
    }
  });

  app.delete("/api/youtube/config/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteYouTubeConfig(parseInt(id));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete YouTube config" });
    }
  });

  // Podcast routes
  app.get("/api/podcasts", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const search = req.query.search as string;
      
      const result = await storage.getPodcasts(limit, offset, search);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch podcasts" });
    }
  });

  app.post("/api/podcasts", async (req, res) => {
    try {
      const podcastData = insertYoutubeTranscriptionsAltSchema.parse(req.body);
      const podcast = await storage.createPodcast(podcastData);
      res.status(201).json(podcast);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create podcast" });
    }
  });

  // Podcasts config routes
  app.get("/api/podcasts/config", async (req, res) => {
    try {
      const config = await storage.getPodcastsConfigs();
      res.json(config);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch podcasts config" });
    }
  });

  app.post("/api/podcasts/config", async (req, res) => {
    try {
      const configData = insertPodcastsConfigSchema.parse(req.body);
      const config = await storage.createPodcastsConfig(configData);
      res.status(201).json(config);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create podcasts config" });
    }
  });

  app.delete("/api/podcasts/config/:name", async (req, res) => {
    try {
      const { name } = req.params;
      await storage.deletePodcastsConfig(decodeURIComponent(name));
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete podcasts config" });
    }
  });

  // Database browser routes
  app.get("/api/database/tables", async (req, res) => {
    try {
      const result = await storage.db.execute("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name");
      res.json({ tables: result.rows });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tables" });
    }
  });

  app.post("/api/database/query", async (req, res) => {
    try {
      const { query } = req.body;
      
      if (!query || typeof query !== 'string') {
        return res.status(400).json({ error: "Query is required" });
      }

      // Basic safety check - prevent only the most dangerous operations
      const dangerousKeywords = ['DROP DATABASE', 'DROP SCHEMA', 'CREATE USER', 'GRANT ALL', 'REVOKE ALL', 'TRUNCATE'];
      const upperQuery = query.toUpperCase();
      
      for (const keyword of dangerousKeywords) {
        if (upperQuery.includes(keyword)) {
          return res.status(403).json({ error: `Operation '${keyword}' is not allowed for security` });
        }
      }

      const result = await storage.db.execute(query);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to execute query" });
    }
  });

  // Google Sheets sync routes
  const googleServiceAccountSchema = z.object({
    type: z.literal("service_account"),
    project_id: z.string().min(1),
    private_key_id: z.string().min(1),
    private_key: z.string().min(1),
    client_email: z.string().email(),
    client_id: z.string().min(1),
    auth_uri: z.string().url().optional(),
    token_uri: z.string().url().optional(),
    auth_provider_x509_cert_url: z.string().url().optional(),
    client_x509_cert_url: z.string().url().optional(),
  });

  const googleSheetsRequestSchema = z.object({
    spreadsheetId: z.string().min(1, "Spreadsheet ID is required"),
    credentials: z.string().min(1, "Credentials are required").transform((val, ctx) => {
      try {
        const parsed = JSON.parse(val);
        const validation = googleServiceAccountSchema.safeParse(parsed);
        if (!validation.success) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Invalid service account credentials format",
          });
          return z.NEVER;
        }
        return validation.data;
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Invalid JSON format for credentials",
        });
        return z.NEVER;
      }
    }),
    sheetName: z.string().optional(),
  });

  app.post("/api/google-sheets/sync-from-sheets", async (req, res) => {
    try {
      // Use environment variables if available, otherwise use request body
      const envSpreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
      const envCredentials = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
      
      let spreadsheetId: string;
      let credentials: any;

      if (envSpreadsheetId && envCredentials) {
        spreadsheetId = envSpreadsheetId;
        credentials = JSON.parse(envCredentials);
      } else {
        const validation = googleSheetsRequestSchema.safeParse(req.body);
        
        if (!validation.success) {
          return res.status(400).json({ error: validation.error.errors[0].message });
        }

        spreadsheetId = validation.data.spreadsheetId;
        credentials = validation.data.credentials;
      }

      const { GoogleSheetsService } = await import('./google-sheets');
      const sheetsService = new GoogleSheetsService({
        spreadsheetId,
        credentials,
      });

      const result = await sheetsService.syncToDatabase(storage);
      res.json(result);
    } catch (error: any) {
      // Sanitize error message
      const message = error.message?.includes('permission') || error.message?.includes('auth')
        ? "Authentication failed. Please check your credentials and permissions."
        : "Failed to sync from Google Sheets";
      res.status(500).json({ error: message });
    }
  });

  app.post("/api/google-sheets/export-to-sheets", async (req, res) => {
    try {
      // Use environment variables if available, otherwise use request body
      const envSpreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
      const envCredentials = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
      
      let spreadsheetId: string;
      let credentials: any;
      let sheetName: string | undefined;

      if (envSpreadsheetId && envCredentials) {
        spreadsheetId = envSpreadsheetId;
        credentials = JSON.parse(envCredentials);
        sheetName = req.body?.sheetName;
      } else {
        const validation = googleSheetsRequestSchema.safeParse(req.body);
        
        if (!validation.success) {
          return res.status(400).json({ error: validation.error.errors[0].message });
        }

        spreadsheetId = validation.data.spreadsheetId;
        credentials = validation.data.credentials;
        sheetName = validation.data.sheetName;
      }

      const { GoogleSheetsService } = await import('./google-sheets');
      const sheetsService = new GoogleSheetsService({
        spreadsheetId,
        credentials,
      });

      await sheetsService.exportFromDatabase(storage, sheetName || 'Trust Sources');
      res.json({ success: true, message: "Trust sources exported to Google Sheets successfully" });
    } catch (error: any) {
      // Sanitize error message
      const message = error.message?.includes('permission') || error.message?.includes('auth')
        ? "Authentication failed. Please check your credentials and permissions."
        : "Failed to export to Google Sheets";
      res.status(500).json({ error: message });
    }
  });

  // Check if Google Sheets credentials are configured
  app.get("/api/google-sheets/config-status", async (req, res) => {
    const hasEnvCredentials = !!(process.env.GOOGLE_SHEETS_SPREADSHEET_ID && process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
    res.json({ 
      configured: hasEnvCredentials,
      spreadsheetId: hasEnvCredentials ? process.env.GOOGLE_SHEETS_SPREADSHEET_ID : null
    });
  });

  app.post("/api/google-sheets/create-template", async (req, res) => {
    try {
      // Use environment variables if available, otherwise use request body
      const envSpreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
      const envCredentials = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
      
      let spreadsheetId: string;
      let credentials: any;
      let sheetName: string | undefined;

      if (envSpreadsheetId && envCredentials) {
        spreadsheetId = envSpreadsheetId;
        credentials = JSON.parse(envCredentials);
        sheetName = req.body?.sheetName;
      } else {
        const validation = googleSheetsRequestSchema.safeParse(req.body);
        
        if (!validation.success) {
          return res.status(400).json({ error: validation.error.errors[0].message });
        }

        spreadsheetId = validation.data.spreadsheetId;
        credentials = validation.data.credentials;
        sheetName = validation.data.sheetName;
      }

      const { GoogleSheetsService } = await import('./google-sheets');
      const sheetsService = new GoogleSheetsService({
        spreadsheetId,
        credentials,
      });

      await sheetsService.createTemplateSheet(sheetName || 'Trust Sources');
      res.json({ success: true, message: "Template sheet created successfully" });
    } catch (error: any) {
      // Sanitize error message
      const message = error.message?.includes('permission') || error.message?.includes('auth')
        ? "Authentication failed. Please check your credentials and permissions."
        : "Failed to create template sheet";
      res.status(500).json({ error: message });
    }
  });

  // Export routes
  app.get("/api/export/:format", async (req, res) => {
    try {
      const { format } = req.params;
      const { platform, startDate, endDate } = req.query;

      if (!['csv', 'json', 'sql'].includes(format)) {
        return res.status(400).json({ error: "Invalid export format" });
      }

      // For now, return a simple response indicating export would be generated
      res.json({ 
        message: `Export in ${format} format would be generated`,
        platform,
        startDate,
        endDate
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to export data" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
