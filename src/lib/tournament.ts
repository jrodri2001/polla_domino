import type { Bye, Game, Player, Round } from "@/lib/types";

export interface Standing {
  player: Player;
  wins: number;
  losses: number;
  played: number;
  pf: number;
  pa: number;
  diff: number;
}

export function playersOf(g: Game): [string, string, string, string] {
  return [g.team1_player1, g.team1_player2, g.team2_player1, g.team2_player2];
}

/** The table of one tournament: most wins first, then point difference, then points for. */
export function computeStandings(players: Iterable<Player>, games: Game[]): Standing[] {
  const map = new Map<string, Standing>();
  for (const player of players) {
    map.set(player.id, { player, wins: 0, losses: 0, played: 0, pf: 0, pa: 0, diff: 0 });
  }

  for (const g of games) {
    if (g.status !== "completed" || g.team1_score == null || g.team2_score == null) continue;
    const t1Won = g.team1_score > g.team2_score;
    playersOf(g).forEach((pid, i) => {
      const s = map.get(pid);
      if (!s) return;
      const inTeam1 = i < 2;
      s.played++;
      s.pf += inTeam1 ? g.team1_score! : g.team2_score!;
      s.pa += inTeam1 ? g.team2_score! : g.team1_score!;
      if (inTeam1 === t1Won) s.wins++;
      else s.losses++;
    });
  }

  const list = [...map.values()];
  for (const s of list) s.diff = s.pf - s.pa;
  return list.sort((a, b) => b.wins - a.wins || b.diff - a.diff || b.pf - a.pf);
}

export interface NextGame {
  /** The first game this player still has to finish, in round order. */
  game: Game | null;
  round: Round | null;
  /** The round being played now, when this player rests in it. */
  restingIn: Round | null;
}

export function findNextGame(rounds: Round[], games: Game[], byes: Bye[], playerId: string): NextGame {
  const ordered = [...rounds].sort((a, b) => a.round_number - b.round_number);
  const open = (r: Round) => games.filter((g) => g.round_id === r.id && g.status !== "completed");

  const current = ordered.find((r) => open(r).length > 0);
  const rests = !!current && byes.some((b) => b.round_id === current.id && b.player_id === playerId);

  for (const round of ordered) {
    const game = open(round).find((g) => playersOf(g).includes(playerId));
    if (game) return { game, round, restingIn: rests ? current : null };
  }
  return { game: null, round: null, restingIn: rests ? current : null };
}
