"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { getTournamentLeaderboardData } from "@/lib/actions";
import GameRow from "@/components/GameRow";
import GameHeader from "@/components/GameHeader";
import type { Tournament, Player, Game, Bye, Round, UserRole, Hand } from "@/lib/types";

interface Standing {
  player: Player;
  wins: number;
  losses: number;
  played: number;
  pf: number;
  pa: number;
  diff: number;
}

export default function LeaderboardPage() {
  const { id } = useParams<{ id: string }>();
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [players, setPlayers] = useState<Map<string, Player>>(new Map());
  const [rounds, setRounds] = useState<Round[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [byes, setByes] = useState<Bye[]>([]);
  const [handsMap, setHandsMap] = useState<Map<string, Hand[]>>(new Map());
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [canScore, setCanScore] = useState(false);
  const refreshRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    async function fetchAll() {
      const data = await getTournamentLeaderboardData(id);
      if (!data) return;
      setTournament(data.tournament);
      setPlayers(new Map(Object.entries(data.players)));
      setRounds(data.rounds);
      setGames(data.games);
      setByes(data.byes);
      setHandsMap(new Map(Object.entries(data.handsMap)));
      setUserRole(data.userRole as UserRole);
      setMyPlayerId(data.myPlayerId);
      setCanScore(data.canScore);
    }

    refreshRef.current = fetchAll;
    fetchAll();

    let es: EventSource | null = null;
    try {
      es = new EventSource(`/api/events?tournamentId=${id}`);
      es.onmessage = () => {
        fetchAll();
      };
    } catch {
      // EventSource fallback
    }

    return () => {
      es?.close();
    };
  }, [id]);

  // ── Compute standings ────────────────────────────────────────────────────
  const standings: Standing[] = useMemo(() => {
    const map = new Map<string, Standing>();
    for (const [pid, player] of players) {
      map.set(pid, { player, wins: 0, losses: 0, played: 0, pf: 0, pa: 0, diff: 0 });
    }

    for (const g of games) {
      if (g.status !== "completed" || g.team1_score == null || g.team2_score == null)
        continue;

      const t1Won = g.team1_score > g.team2_score;
      const team1 = [g.team1_player1, g.team1_player2];
      const team2 = [g.team2_player1, g.team2_player2];

      for (const pid of team1) {
        const s = map.get(pid);
        if (!s) continue;
        s.played++;
        s.pf += g.team1_score;
        s.pa += g.team2_score;
        if (t1Won) s.wins++;
        else s.losses++;
      }
      for (const pid of team2) {
        const s = map.get(pid);
        if (!s) continue;
        s.played++;
        s.pf += g.team2_score;
        s.pa += g.team1_score;
        if (!t1Won) s.wins++;
        else s.losses++;
      }
    }

    const arr = [...map.values()];
    for (const s of arr) s.diff = s.pf - s.pa;
    arr.sort((a, b) => b.wins - a.wins || b.diff - a.diff || b.pf - a.pf);
    return arr;
  }, [players, games]);

  // ── Group games by round ───────────────────────────────────────────────
  const roundMap = useMemo(() => {
    const map = new Map<string, { round: Round; games: Game[]; byes: Bye[] }>();
    for (const r of rounds) {
      map.set(r.id, { round: r, games: [], byes: [] });
    }
    for (const g of games) {
      map.get(g.round_id)?.games.push(g);
    }
    for (const b of byes) {
      map.get(b.round_id)?.byes.push(b);
    }
    return [...map.values()].sort((a, b) => a.round.round_number - b.round.round_number);
  }, [rounds, games, byes]);

  const completedRounds = roundMap.filter((r) =>
    r.games.length > 0 && r.games.every((g) => g.status === "completed"),
  );
  const pendingRounds = roundMap.filter((r) =>
    r.games.some((g) => g.status !== "completed"),
  );

  const totalGames = games.length;
  const completedGames = games.filter((g) => g.status === "completed").length;

  function playerName(pid: string) {
    return players.get(pid)?.name ?? "?";
  }

  // Admins score from the admin page, so this one stays read-only for them.
  const isScorer = canScore && userRole !== "admin";

  function renderGame(g: Game) {
    const props = { game: g, hands: handsMap.get(g.id) ?? [], playerName };
    return isScorer ? (
      <GameRow key={g.id} {...props} onSave={() => refreshRef.current?.()} />
    ) : (
      <LeaderboardGameRow key={g.id} {...props} />
    );
  }

  if (!tournament) return <p className="text-muted">Cargando...</p>;

  const statusLabel: Record<string, string> = {
    setup: "Configurando",
    active: "En Juego",
    completed: "Finalizado",
  };

  // Scorers come here to enter points, so they get the games above the table.
  const pendingGames = pendingRounds.length > 0 && (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">Juegos Pendientes</h2>
      {pendingRounds.map(({ round, games: rGames, byes: rByes }) => (
        <div key={round.id} className="rounded-lg border border-border bg-surface">
          <div className="border-b border-border px-4 py-2.5">
            <h3 className="text-sm font-semibold">Ronda {round.round_number}</h3>
            {rByes.length > 0 && (
              <p className="text-xs text-muted">
                Descansan: {rByes.map((b) => playerName(b.player_id)).join(", ")}
              </p>
            )}
          </div>
          <div className="divide-y divide-border">
            {rGames.map(renderGame)}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{tournament.name}</h1>
          <p className="text-sm text-muted">
            Tabla de posiciones &middot;{" "}
            <span
              className={
                tournament.status === "active" ? "text-primary" : "text-muted"
              }
            >
              {statusLabel[tournament.status]}
            </span>
          </p>
        </div>
        {userRole === "admin" && (
          <Link
            href={`/admin/tournament/${id}`}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-surface"
          >
            Administrar
          </Link>
        )}
      </div>

      {tournament.status === "active" && (
        <p className="flex items-center gap-2 text-xs text-primary">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
          </span>
          Actualización en tiempo real
        </p>
      )}

      {isScorer && (
        <p className="rounded-lg border border-primary/40 bg-primary/5 px-4 py-3 text-sm">
          Puedes anotar los resultados de este torneo. Toca un juego para abrirlo.
        </p>
      )}

      {isScorer && pendingGames}

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-surface text-left text-muted">
            <tr>
              <th className="px-1.5 py-3 text-center font-medium sm:px-4">#</th>
              <th className="px-1.5 py-3 font-medium sm:px-4">Jugador</th>
              <th className="px-1.5 py-3 text-center font-medium sm:px-4">PJ</th>
              <th className="px-1.5 py-3 text-center font-medium sm:px-4">G</th>
              <th className="px-1.5 py-3 text-center font-medium sm:px-4">P</th>
              <th className="hidden px-1.5 py-3 text-center font-medium sm:px-4 sm:table-cell">PF</th>
              <th className="hidden px-1.5 py-3 text-center font-medium sm:px-4 sm:table-cell">PC</th>
              <th className="px-1.5 py-3 text-center font-medium sm:px-4">DIF</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {standings.map((s, i) => (
              <tr
                key={s.player.id}
                className={`hover:bg-surface-hover ${!s.player.active ? "opacity-50" : ""} ${s.player.id === myPlayerId ? "bg-accent/10 ring-1 ring-inset ring-accent/30" : i < 2 ? "bg-primary/5" : ""}`}
              >
                <td className="px-1.5 py-3 text-center font-bold sm:px-4">
                  {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}
                </td>
                <td className="break-words px-1.5 py-3 font-medium sm:whitespace-nowrap sm:px-4">
                  {s.player.name}
                  {!s.player.active && (
                    <span className="ml-1.5 text-xs text-danger">(inactivo)</span>
                  )}
                  {s.player.id === myPlayerId && (
                    <span className="ml-1.5 text-xs text-accent">(tú)</span>
                  )}
                </td>
                <td className="px-1.5 py-3 text-center sm:px-4">{s.played}</td>
                <td className="px-1.5 py-3 text-center font-semibold text-primary sm:px-4">
                  {s.wins}
                </td>
                <td className="px-1.5 py-3 text-center text-danger sm:px-4">{s.losses}</td>
                <td className="hidden px-1.5 py-3 text-center sm:px-4 sm:table-cell">{s.pf}</td>
                <td className="hidden px-1.5 py-3 text-center sm:px-4 sm:table-cell">{s.pa}</td>
                <td
                  className={`px-1.5 py-3 text-center font-mono font-semibold sm:px-4 ${
                    s.diff > 0
                      ? "text-primary"
                      : s.diff < 0
                        ? "text-danger"
                        : "text-muted"
                  }`}
                >
                  {s.diff > 0 ? `+${s.diff}` : s.diff}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted">
        PJ = Jugados &middot; G = Ganados &middot; P = Perdidos &middot; DIF = Diferencia de puntos
        <span className="sm:hidden"> &middot; Gira el teléfono para ver los puntos a favor y en contra</span>
        <span className="hidden sm:inline"> &middot; PF = Puntos a favor &middot; PC = Puntos en contra</span>
      </p>

      {/* ── Progress ──────────────────────────────────────────────── */}
      {totalGames > 0 && (
        <div>
          <div className="mb-1 flex justify-between text-xs text-muted">
            <span>Progreso</span>
            <span>{completedGames}/{totalGames} juegos completados</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${(completedGames / totalGames) * 100}%` }}
            />
          </div>
        </div>
      )}

      {!isScorer && pendingGames}

      {/* ── Completed results ─────────────────────────────────────── */}
      {completedRounds.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold">Resultados</h2>
          {[...completedRounds].reverse().map(({ round, games: rGames, byes: rByes }) => (
            <div key={round.id} className="rounded-lg border border-border bg-surface">
              <div className="border-b border-border px-4 py-2.5">
                <h3 className="text-sm font-semibold">Ronda {round.round_number}</h3>
                {rByes.length > 0 && (
                  <p className="text-xs text-muted">
                    Descansaron: {rByes.map((b) => playerName(b.player_id)).join(", ")}
                  </p>
                )}
              </div>
              <div className="divide-y divide-border">
                {rGames.map(renderGame)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Game row for player view (mirrors admin GameRow, read-only) ─────────────

function LeaderboardGameRow({
  game,
  hands,
  playerName,
}: {
  game: Game;
  hands: Hand[];
  playerName: (id: string) => string;
}) {
  const [expanded, setExpanded] = useState(game.status === "in_progress");
  const hasHands = hands.length > 0;

  return (
    <div>
      <GameHeader
        game={game}
        handCount={hands.length}
        playerName={playerName}
        expanded={expanded}
        onToggle={() => setExpanded((v) => !v)}
      />

      {/* ── Collapsible body (read-only hand history) ─────────────── */}
      {expanded && hasHands && (
        <div className="border-t border-border/50 px-4 pb-3 pt-2">
          <div className="space-y-1">
            {hands.map((h) => (
              <div key={h.id} className="flex items-center justify-center gap-4 text-xs text-muted">
                <span className="w-8 text-right font-mono">M{h.hand_number}</span>
                <span className={`w-10 text-right font-mono ${h.team1_points > 0 ? "font-semibold text-foreground" : ""}`}>
                  +{h.team1_points}
                </span>
                <span className={`w-10 font-mono ${h.team2_points > 0 ? "font-semibold text-foreground" : ""}`}>
                  +{h.team2_points}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
