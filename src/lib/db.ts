import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { applySchema } from "./schema";

// DB_PATH lets a dev/test environment use its own database (see .env.example).
const dbPath = path.resolve(
  process.env.DB_PATH || path.join(process.cwd(), "data", "polla.db")
);
const dbDirectory = path.dirname(dbPath);
if (!fs.existsSync(dbDirectory)) {
  fs.mkdirSync(dbDirectory, { recursive: true });
}

// Singleton across HMR in dev
declare global {
  // eslint-disable-next-line no-var
  var __pollaDb: Database.Database | undefined;
}

function initDb(): Database.Database {
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  applySchema(db);

  return db;
}

export const db: Database.Database = globalThis.__pollaDb ?? (globalThis.__pollaDb = initDb());
