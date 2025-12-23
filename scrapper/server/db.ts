import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

neonConfig.webSocketConstructor = ws;

// HARDCODED DATABASE CONNECTION - NO ENV VARIABLES
const NEON_DATABASE_URL = "postgresql://neondb_owner:npg_adEVu6O3sIoG@ep-tight-brook-ad4lyi5a.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require";

const poolConfig: any = { connectionString: NEON_DATABASE_URL };

export const pool = new Pool(poolConfig);
export const db = drizzle({ client: pool, schema });