// Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { computeStandings, findNextGame } from "./tournament.ts";
import type { Game, Player, Round } from "./types.ts";

const player = (id: string) => ({ id, name: id }) as Player;
const round = (n: number): Round => ({ id: `r${n}`, tournament_id: "t", round_number: n });
const game = (id: string, r: number, table: string, status: Game["status"], s1: number | null = null, s2: number | null = null): Game => ({
  id, round_id: `r${r}`, table_number: 1, status, team1_score: s1, team2_score: s2, salidor_player_id: null,
  team1_player1: table[0], team1_player2: table[1], team2_player1: table[2], team2_player2: table[3],
});

test("standings count finished games only, by wins and then difference", () => {
  const table = computeStandings([..."abcd"].map(player), [
    game("1", 1, "abcd", "completed", 100, 40),
    game("2", 2, "acbd", "completed", 100, 90),
    game("3", 3, "adbc", "in_progress", 0, 95),
  ]);
  assert.deepEqual(table.map((s) => [s.player.id, s.wins, s.losses, s.diff]), [
    ["a", 2, 0, 70], ["b", 1, 1, 50], ["c", 1, 1, -50], ["d", 0, 2, -70],
  ]);
});

const rounds = [round(2), round(1), round(3)];

test("the next game is the first unfinished one in round order", () => {
  const games = [game("late", 3, "abcd", "pending"), game("done", 1, "abcd", "completed", 100, 0), game("now", 2, "abce", "in_progress", 10, 0)];
  assert.equal(findNextGame(rounds, games, [], "a").game?.id, "now");
  assert.equal(findNextGame(rounds, games, [], "a").round?.round_number, 2);
});

test("a resting player sees the round they rest in and the game after it", () => {
  const games = [game("g1", 1, "abcd", "pending"), game("g2", 2, "abce", "pending")];
  const next = findNextGame(rounds, games, [{ round_id: "r1", player_id: "e" }], "e");
  assert.equal(next.restingIn?.round_number, 1);
  assert.equal(next.game?.id, "g2");
});

test("no next game once everything is played", () => {
  const next = findNextGame(rounds, [game("g1", 1, "abcd", "completed", 100, 0)], [], "a");
  assert.deepEqual(next, { game: null, round: null, restingIn: null });
});
