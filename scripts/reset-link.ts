/**
 * Prints a one-time link to set a new password, for when no admin can sign in.
 *
 *   npm run reset-link -- someone@example.com
 *
 * Uses DB_PATH (default data/polla.db) and SITE_URL, also read from .env.local.
 */
import Database from "better-sqlite3";
import path from "node:path";
import { createResetToken } from "../src/lib/passwords.ts";

const email = process.argv[2];
if (!email) {
  console.error("Usage: npm run reset-link -- <email>");
  process.exit(1);
}
const db = new Database(
  path.resolve(process.env.DB_PATH || path.join(process.cwd(), "data", "polla.db")),
  { fileMustExist: true }
);
const token = createResetToken(db, email);
db.close();
if (!token) {
  console.error("No active player has that email.");
  process.exit(1);
}
const site = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
console.log(`${site}/reset-password?token=${token}`);
console.log("Valid for 24 hours, one use.");
