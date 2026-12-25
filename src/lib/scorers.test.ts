// Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import Database from "better-sqlite3";
import { applySchema } from "./schema.ts";
import { canScoreTournament, getScorableGame, listScorers, pruneScorers, setScorer } from "./scorers.ts";

const player = (playerId: string) => ({ playerId, role: "player" as const });
const admin = { playerId: "admin", role: "admin" as const };

/** Two active tournaments, t1 and t2, with players a-d in both and e in neither. */
function setup() {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  applySchema(db);
  for (const id of ["a", "b", "c", "d", "e"]) {
    db.prepare("INSERT INTO players (id, name, email) VALUES (?, ?, ?)").run(id, id, `${id}@example.com`);
  }
  for (const t of ["t1", "t2"]) {
    db.prepare("INSERT INTO tournaments (id, name, table_count, status) VALUES (?, ?, 1, 'active')").run(t, t);
    for (const p of ["a", "b", "c", "d"]) {
      db.prepare("INSERT INTO tournament_players (tournament_id, player_id) VALUES (?, ?)").run(t, p);
    }
    db.prepare("INSERT INTO rounds (id, tournament_id, round_number) VALUES (?, ?, 1)").run(`${t}-r`, t);
    db.prepare(`
      INSERT INTO games (id, round_id, table_number, team1_player1, team1_player2, team2_player1, team2_player2)
      VALUES (?, ?, 1, 'a', 'b', 'c', 'd')
    `).run(`${t}-g`, `${t}-r`);
  }
  return db;
}

test("a scorer can score only in the tournament they were given", () => {
  const db = setup();
  assert.equal(setScorer(db, "t1", "a", true), null);
  assert.equal(getScorableGame(db, player("a"), "t1-g").error, undefined);
  assert.ok(getScorableGame(db, player("a"), "t2-g").error);
  assert.ok(getScorableGame(db, player("b"), "t1-g").error);
  assert.ok(getScorableGame(db, null, "t1-g").error);
  assert.ok(getScorableGame(db, player("a"), "nope").error);
});

test("taking the permission away works at once", () => {
  const db = setup();
  setScorer(db, "t1", "a", true);
  setScorer(db, "t1", "a", true);
  setScorer(db, "t1", "a", false);
  assert.equal(canScoreTournament(db, player("a"), "t1"), false);
  assert.deepEqual(listScorers(db, "t1"), []);
});

test("only players of the tournament can be scorers", () => {
  const db = setup();
  assert.ok(setScorer(db, "t1", "e", true));
  setScorer(db, "t1", "a", true);
  setScorer(db, "t1", "b", true);
  db.prepare("DELETE FROM tournament_players WHERE tournament_id = 't1' AND player_id = 'a'").run();
  assert.equal(canScoreTournament(db, player("a"), "t1"), false);
  pruneScorers(db, "t1");
  assert.deepEqual(listScorers(db, "t1"), ["b"]);
});

test("a finished tournament is closed to scorers but not to admins", () => {
  const db = setup();
  setScorer(db, "t1", "a", true);
  db.prepare("UPDATE tournaments SET status = 'completed' WHERE id = 't1'").run();
  assert.equal(canScoreTournament(db, player("a"), "t1"), false);
  assert.equal(canScoreTournament(db, admin, "t1"), true);
});

test("deleting a tournament or a player deletes the permission", () => {
  const db = setup();
  setScorer(db, "t1", "a", true);
  setScorer(db, "t2", "e", true);
  db.prepare("INSERT INTO tournament_scorers VALUES ('t2', 'e')").run();
  db.prepare("DELETE FROM players WHERE id = 'e'").run();
  db.prepare("DELETE FROM tournaments WHERE id = 't1'").run();
  assert.equal((db.prepare("SELECT COUNT(*) n FROM tournament_scorers").get() as { n: number }).n, 0);
});
