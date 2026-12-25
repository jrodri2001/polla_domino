// Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import Database from "better-sqlite3";
import { applySchema } from "./schema.ts";
import { createResetToken, newPasswordError, redeemResetToken } from "./passwords.ts";

function setup() {
  const db = new Database(":memory:");
  applySchema(db);
  const add = db.prepare("INSERT INTO players (id, name, email, active) VALUES (?, ?, ?, ?)");
  add.run("a", "Ana", "Ana@example.com", 1);
  add.run("b", "Bruno", "bruno@example.com", 1);
  add.run("c", "Carla", "carla@example.com", 0);
  const hash = (id: string) =>
    (db.prepare("SELECT password_hash h FROM players WHERE id = ?").get(id) as { h: string | null }).h;
  return { db, hash };
}

test("a link changes only its own player's password, once", () => {
  const { db, hash } = setup();
  const token = createResetToken(db, "ana@example.com")!;
  assert.equal(redeemResetToken(db, token, "new"), true);
  assert.equal(hash("a"), "new");
  assert.equal(hash("b"), null);
  assert.equal(redeemResetToken(db, token, "again"), false);
  assert.equal(hash("a"), "new");
});

test("a new link cancels the previous one", () => {
  const { db } = setup();
  const first = createResetToken(db, "ana@example.com")!;
  const second = createResetToken(db, "ana@example.com")!;
  assert.equal(redeemResetToken(db, first, "x"), false);
  assert.equal(redeemResetToken(db, second, "x"), true);
});

test("expired, unknown and stored values are refused", () => {
  const { db, hash } = setup();
  const token = createResetToken(db, "ana@example.com")!;
  const stored = (db.prepare("SELECT token t FROM password_resets").get() as { t: string }).t;
  assert.notEqual(stored, token);
  assert.equal(redeemResetToken(db, stored, "x"), false);
  assert.equal(redeemResetToken(db, "nope", "x"), false);
  db.prepare("UPDATE password_resets SET expires_at = '2020-01-01T00:00:00.000Z'").run();
  assert.equal(redeemResetToken(db, token, "x"), false);
  assert.equal(hash("a"), null);
});

test("inactive and unknown players get no link, and deactivating cancels one", () => {
  const { db } = setup();
  assert.equal(createResetToken(db, "carla@example.com"), null);
  assert.equal(createResetToken(db, "nobody@example.com"), null);
  const token = createResetToken(db, "bruno@example.com")!;
  db.prepare("UPDATE players SET active = 0 WHERE id = 'b'").run();
  assert.equal(redeemResetToken(db, token, "x"), false);
});

test("password rules", () => {
  assert.equal(newPasswordError("Fichas-2027"), null);
  for (const bad of [null, "", "a1!", "12345678!", "abcdefgh!", "abcdefg1"]) {
    assert.ok(newPasswordError(bad));
  }
});
