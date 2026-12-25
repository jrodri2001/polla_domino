/**
 * Creates the SQLite schema and inserts made-up demo players.
 *
 *   npm run seed                       # seeds data/polla.db
 *   DB_PATH=data/dev.db npm run seed   # same DB_PATH the app reads
 *
 * Requires Node.js 22.18+ (runs TypeScript directly). Refuses to touch a
 * database that already has players, so it never mixes with real data.
 * All emails use the reserved example.com domain. Every seeded player gets
 * DEFAULT_PLAYER_PASSWORD (see .env.example) as their password.
 */
import bcrypt from "bcryptjs";
import Database from "better-sqlite3";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { applySchema } from "../src/lib/schema.ts";

const password = process.env.DEFAULT_PLAYER_PASSWORD;
if (!password) {
  console.error("Missing DEFAULT_PLAYER_PASSWORD. Set it in the environment before seeding.");
  process.exit(1);
}
const passwordHash = bcrypt.hashSync(password, 10);

const dbPath = path.resolve(
  process.env.DB_PATH || path.join(process.cwd(), "data", "polla.db")
);
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const PLAYERS: { name: string; role: "admin" | "player" }[] = [
  { name: "Ana Admin", role: "admin" },
  { name: "Bruno Blanco", role: "player" },
  { name: "Carla Capicúa", role: "player" },
  { name: "Diego Doble", role: "player" },
  { name: "Elena Esquina", role: "player" },
  { name: "Fabio Ficha", role: "player" },
  { name: "Gabriela Tranque", role: "player" },
  { name: "Héctor Mano", role: "player" },
  { name: "Isabel Pase", role: "player" },
  { name: "Jorge Pollona", role: "player" },
  { name: "Karina Salida", role: "player" },
  { name: "Luis Zapato", role: "player" },
];

function emailFor(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".");
  return `${slug}@example.com`;
}

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
applySchema(db);

const { n } = db.prepare("SELECT COUNT(*) AS n FROM players").get() as { n: number };
if (n > 0) {
  console.error(
    `Refusing to seed: ${dbPath} already has ${n} player(s). ` +
      "Point DB_PATH at a new file or move the existing database aside."
  );
  process.exit(1);
}

const insert = db.prepare(
  "INSERT INTO players (id, name, email, active, role, password_hash) VALUES (?, ?, ?, 1, ?, ?)"
);
db.transaction(() => {
  for (const p of PLAYERS) insert.run(crypto.randomUUID(), p.name, emailFor(p.name), p.role, passwordHash);
})();

console.log(`Seeded ${PLAYERS.length} demo players into ${dbPath}`);
console.log(`Admin account: ${emailFor(PLAYERS[0].name)} (password: DEFAULT_PLAYER_PASSWORD)`);
db.close();
