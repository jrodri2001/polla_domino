import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { applySchema } from "./schema";

// DB_PATH lets a dev/test environment use its own database (see .env.example).
const dbPath = path.resolve(
  process.env.DB_PATH || path.join(process.cwd(), "data", "polla.db")
);
// `next build` loads this module in several workers at once. Give each one a
// throwaway database so a build never opens, or races to create, the real file.
const isBuild = process.env.NEXT_PHASE === "phase-production-build";
const dbDirectory = path.dirname(dbPath);
if (!isBuild && !fs.existsSync(dbDirectory)) {
  fs.mkdirSync(dbDirectory, { recursive: true });
}

// Singleton across HMR in dev
declare global {
  // eslint-disable-next-line no-var
  var __pollaDb: Database.Database | undefined;
}

function initDb(): Database.Database {
  const db = new Database(isBuild ? ":memory:" : dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  applySchema(db);

  return db;
}

export const db: Database.Database = globalThis.__pollaDb ?? (globalThis.__pollaDb = initDb());
