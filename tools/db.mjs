// A Postgres connection to push-staging, from STAGING_DB_URL in .env.
// Run the tools with: node --env-file=.env tools/<tool>.mjs
// The connection string holds the database password: never print it.
import pg from "pg";

export async function connect() {
  const url = process.env.STAGING_DB_URL;
  if (!url) throw new Error("STAGING_DB_URL is not set. Run with: node --env-file=.env tools/<tool>.mjs");
  const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();
  return client;
}
