import { randomInt } from "node:crypto";

type Table = readonly [string, string, string, string];

/**
 * Picks who starts a game, in place of everyone drawing a tile for the highest.
 * Each of the four players has the same chance.
 */
export function drawSalidor(players: Table, pick: (n: number) => number = randomInt): string {
  return players[pick(players.length)];
}
