import { db } from "./db";
import { sql } from "drizzle-orm";

export class DatasourceAPI {
  // LinkedIn Config methods
  async getLinkedinConfigs() {
    const result = await db.execute(sql`
      SELECT * FROM linkedin_config ORDER BY createdat DESC
    `);
    return Array.from(result);
  }

  async createLinkedinConfig(data: { name: string; url: string; topic?: string }) {
    const result = await db.execute(sql`
      INSERT INTO linkedin_config (name, url, topic, createdat) 
      VALUES (${data.name}, ${data.url}, ${data.topic || null}, NOW()) 
      RETURNING *
    `);
    return Array.from(result)[0];
  }

  async deleteLinkedinConfig(name: string) {
    await db.execute(sql`DELETE FROM linkedin_config WHERE name = ${name}`);
    return true;
  }

  // YouTube Config methods
  async getYoutubeConfigs() {
    const result = await db.execute(sql`
      SELECT * FROM youtube_config ORDER BY createdat DESC
    `);
    return Array.from(result);
  }

  async createYoutubeConfig(data: { search_terms: string; topic?: string }) {
    const result = await db.execute(sql`
      INSERT INTO youtube_config (search_terms, topic, createdat) 
      VALUES (${data.search_terms}, ${data.topic || null}, NOW()) 
      RETURNING *
    `);
    return Array.from(result)[0];
  }

  async deleteYoutubeConfig(search_terms: string) {
    await db.execute(sql`DELETE FROM youtube_config WHERE search_terms = ${search_terms}`);
    return true;
  }

  // Tweets Config methods
  async getTweetsConfigs() {
    const result = await db.execute(sql`
      SELECT * FROM tweets_config ORDER BY createdat DESC
    `);
    return Array.from(result);
  }

  async createTweetsConfig(data: { tweeter_url: string; topic?: string }) {
    const result = await db.execute(sql`
      INSERT INTO tweets_config (tweeter_url, topic, createdat) 
      VALUES (${data.tweeter_url}, ${data.topic || null}, NOW()) 
      RETURNING *
    `);
    return Array.from(result)[0];
  }

  async deleteTweetsConfig(tweeter_url: string) {
    await db.execute(sql`DELETE FROM tweets_config WHERE tweeter_url = ${tweeter_url}`);
    return true;
  }

  // Podcasts Config methods
  async getPodcastsConfigs() {
    const result = await db.execute(sql`
      SELECT * FROM podcasts_config ORDER BY createdat DESC
    `);
    return Array.from(result);
  }

  async createPodcastsConfig(data: { name: string; url: string; topic?: string }) {
    const result = await db.execute(sql`
      INSERT INTO podcasts_config (name, url, topic, createdat) 
      VALUES (${data.name}, ${data.url}, ${data.topic || null}, NOW()) 
      RETURNING *
    `);
    return Array.from(result)[0];
  }

  async deletePodcastsConfig(name: string) {
    await db.execute(sql`DELETE FROM podcasts_config WHERE name = ${name}`);
    return true;
  }

  // TikTok Config methods
  async getTiktokConfigs() {
    const result = await db.execute(sql`
      SELECT * FROM tiktok_config ORDER BY createdat DESC
    `);
    return Array.from(result);
  }

  async createTiktokConfig(data: { search_terms: string; topic?: string }) {
    const result = await db.execute(sql`
      INSERT INTO tiktok_config (search_terms, topic, createdat) 
      VALUES (${data.search_terms}, ${data.topic || null}, NOW()) 
      RETURNING *
    `);
    return Array.from(result)[0];
  }

  async deleteTiktokConfig(search_terms: string) {
    await db.execute(sql`DELETE FROM tiktok_config WHERE search_terms = ${search_terms}`);
    return true;
  }
}

export const datasourceAPI = new DatasourceAPI();