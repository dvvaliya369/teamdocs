import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';

import * as schema from './schema';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.');
}

// HTTP-based driver: no connection pool to exhaust on serverless platforms.
// Every query is a single round trip, which is all this app needs.
const sql = neon(connectionString);

export const db = drizzle(sql, { schema });

export * from './schema';
