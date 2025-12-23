import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from "@shared/schema";

// Direct connection to the user's Neon database with actual data
const NEON_DATABASE_URL = 'postgresql://neondb_owner:npg_adEVu6O3sIoG@ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech:5432/neondb?sslmode=require';

console.log('🔗 Connecting to Neon database with podcast data:', NEON_DATABASE_URL.replace(/:[^:]*@/, ':***@'));

// Create new connection pool specifically for the Neon database
const neonClient = postgres(NEON_DATABASE_URL, {
  ssl: 'require',
  max: 20,
  idle_timeout: 30,
  connect_timeout: 15,
  debug: false,
  connection: {
    application_name: 'podcast-trending-app'
  }
});

export const db = drizzle(neonClient, { schema, logger: true });