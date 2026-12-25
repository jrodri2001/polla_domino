import type Database from "better-sqlite3";
import type { Game, UserRole } from "./types";

/**
 * Who may enter scores. Admins always can. A player can only in tournaments
 * they play in, where an admin allowed it, and while the tournament is active.
 */
export interface Scorer {
  playerId: string;
  role: UserRole;
}

export function canScoreTournament(
  db: Database.Database,
  who: Scorer | null,
  tournamentId: string
): boolean {
  if (!who) return false;
  if (who.role === "admin") return true;
  return Boolean(
    db
      .prepare(`
        SELECT 1
        FROM tournament_scorers s
        JOIN tournament_players tp ON tp.tournament_id = s.tournament_id AND tp.player_id = s.player_id
        JOIN tournaments t ON t.id = s.tournament_id
        WHERE s.tournament_id = ? AND s.player_id = ? AND t.status = 'active'
      `)
      .get(tournamentId, who.playerId)
  );
}

/** Finds a game and checks that `who` may change its score. */
export function getScorableGame(
  db: Database.Database,
  who: Scorer | null,
  gameId: string
): { game: Game; tournamentId: string; error?: undefined } | { error: string } {
  const row = db
    .prepare("SELECT g.*, r.tournament_id FROM games g JOIN rounds r ON r.id = g.round_id WHERE g.id = ?")
    .get(gameId) as (Game & { tournament_id: string }) | undefined;

  if (!row) return { error: "Juego no encontrado" };
  if (!canScoreTournament(db, who, row.tournament_id)) {
    return { error: "No tienes permiso para anotar en este torneo" };
  }
  return { game: row, tournamentId: row.tournament_id };
}

export function listScorers(db: Database.Database, tournamentId: string): string[] {
  const rows = db
    .prepare("SELECT player_id FROM tournament_scorers WHERE tournament_id = ?")
    .all(tournamentId) as { player_id: string }[];
  return rows.map((r) => r.player_id);
}

/** Gives or takes away the permission. Returns an error message, or null. */
export function setScorer(
  db: Database.Database,
  tournamentId: string,
  playerId: string,
  allowed: boolean
): string | null {
  if (!allowed) {
    db.prepare("DELETE FROM tournament_scorers WHERE tournament_id = ? AND player_id = ?").run(tournamentId, playerId);
    return null;
  }
  const plays = db
    .prepare("SELECT 1 FROM tournament_players WHERE tournament_id = ? AND player_id = ?")
    .get(tournamentId, playerId);
  if (!plays) return "El jugador no está en este torneo";

  db.prepare("INSERT OR IGNORE INTO tournament_scorers (tournament_id, player_id) VALUES (?, ?)").run(tournamentId, playerId);
  return null;
}

/** Drops the permission of players who are no longer in the tournament. */
export function pruneScorers(db: Database.Database, tournamentId: string): void {
  db.prepare(`
    DELETE FROM tournament_scorers
    WHERE tournament_id = ?
      AND player_id NOT IN (SELECT player_id FROM tournament_players WHERE tournament_id = ?)
  `).run(tournamentId, tournamentId);
}
