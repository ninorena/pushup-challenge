// Runs one SQL file on push-staging, in one transaction.
// Usage: node --env-file=.env tools/apply-sql.mjs supabase/migrations/0001_init.sql
import { readFileSync } from "node:fs";
import { connect } from "./db.mjs";

const file = process.argv[2];
if (!file) throw new Error("Give the SQL file to run.");
const db = await connect();
try {
  await db.query("begin");
  await db.query(readFileSync(file, "utf8"));
  await db.query("commit");
  console.log(`Applied ${file}.`);
} catch (err) {
  await db.query("rollback");
  console.error(`Not applied: ${err.message}`);
  process.exitCode = 1;
} finally {
  await db.end();
}
