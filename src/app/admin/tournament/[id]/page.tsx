"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  generateTournamentSchedule,
  completeTournament,
  renameTournament,
  deleteTournament,
  getTournamentAdminData,
  setTournamentScorer,
} from "@/lib/actions";
import GameRow from "@/components/GameRow";
import type { Tournament, Player, Round, Game, Bye, Hand } from "@/lib/types";

interface FullRound extends Round {
  games: Game[];
  byes: Bye[];
}

export default function TournamentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [players, setPlayers] = useState<Map<string, Player>>(new Map());
  const [playerOrder, setPlayerOrder] = useState<string[]>([]);
  const [rounds, setRounds] = useState<FullRound[]>([]);
  const [handsMap, setHandsMap] = useState<Map<string, Hand[]>>(new Map());
  const [scorerIds, setScorerIds] = useState<string[]>([]);
  const [savingScorer, setSavingScorer] = useState(false);
  const [scorerError, setScorerError] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const refreshRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    async function fetchAll() {
      const data = await getTournamentAdminData(id);
      if (!data) return;
      setTournament(data.tournament);
      setPlayerOrder(data.playerOrder);
      setPlayers(new Map(Object.entries(data.players)));
      setRounds(data.rounds);
      setHandsMap(new Map(Object.entries(data.handsMap)));
      setScorerIds(data.scorerIds);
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

  async function handleGenerate() {
    setGenerating(true);
    setError("");
    const res = await generateTournamentSchedule(id);
    if (res.error) setError(res.error);
    await refreshRef.current?.();
    setGenerating(false);
  }

  async function handleToggleScorer(playerId: string, allowed: boolean) {
    setSavingScorer(true);
    setScorerError("");
    const res = await setTournamentScorer(id, playerId, allowed);
    if (res.error) setScorerError(res.error);
    await refreshRef.current?.();
    setSavingScorer(false);
  }

  async function handleComplete() {
    await completeTournament(id);
    await refreshRef.current?.();
  }

  async function handleRename() {
    if (!nameDraft.trim() || nameDraft.trim() === tournament?.name) {
      setEditingName(false);
      return;
    }
    setSavingName(true);
    const res = await renameTournament(id, nameDraft);
    if (res.error) setError(res.error);
    await refreshRef.current?.();
    setSavingName(false);
    setEditingName(false);
  }

  async function handleRegenerate() {
    if (!confirm("Se borrarán todos los emparejamientos actuales y se generarán nuevos. ¿Continuar?")) return;
    await handleGenerate();
  }

  async function handleCancelTournament() {
    setCanceling(true);
    const res = await deleteTournament(id);
    if (res.error) {
      alert(res.error);
      setCanceling(false);
      setShowCancelConfirm(false);
    } else {
      router.push("/");
    }
  }

  function playerName(pid: string) {
    return players.get(pid)?.name ?? "?";
  }

  function playerNum(pid: string) {
    const idx = playerOrder.indexOf(pid);
    return idx >= 0 ? idx + 1 : "?";
  }

  if (!tournament) {
    return <p className="text-muted">Cargando...</p>;
  }

  const allGames = rounds.flatMap((r) => r.games);
  const completedGames = allGames.filter((g) => g.status === "completed").length;
  const totalGames = allGames.length;
  // Any score counts, so a game being played is never wiped by regenerating.
  const hasResults = allGames.some((g) => g.team1_score != null);
  // Admins can already enter scores, and inactive players can't sign in.
  const scorerCandidates = playerOrder
    .map((pid) => players.get(pid))
    .filter((p): p is Player => !!p && p.active && p.role !== "admin");

  const isFinished = (r: FullRound) => r.games.length > 0 && r.games.every((g) => g.status === "completed");
  const pendingRounds = rounds.filter((r) => !isFinished(r));
  const finishedRounds = rounds.filter(isFinished);

  function renderRound(round: FullRound) {
    return (
      <div
        key={round.id}
        className="rounded-lg border border-border bg-surface"
      >
        <div className="border-b border-border px-4 py-3">
          <h2 className="font-semibold">Ronda {round.round_number}</h2>
          {round.byes.length > 0 && (
            <p className="text-xs text-muted">
              Descansan:{" "}
              {round.byes.map((b) => playerName(b.player_id)).join(", ")}
            </p>
          )}
        </div>

        <div className="divide-y divide-border">
          {round.games.map((game) => (
            <GameRow
              key={game.id}
              game={game}
              hands={handsMap.get(game.id) ?? []}
              playerName={playerName}
              onSave={() => refreshRef.current?.()}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ── Header ───────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          {editingName ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleRename();
                  if (e.key === "Escape") setEditingName(false);
                }}
                className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-2xl font-bold text-foreground focus:border-primary focus:outline-none"
              />
              <button
                onClick={handleRename}
                disabled={savingName}
                className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-background hover:bg-primary-hover disabled:opacity-40"
              >
                {savingName ? "..." : "OK"}
              </button>
              <button
                onClick={() => setEditingName(false)}
                className="rounded-lg px-3 py-1.5 text-sm text-muted hover:text-foreground"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">{tournament.name}</h1>
              <button
                onClick={() => { setNameDraft(tournament.name); setEditingName(true); }}
                className="rounded p-1 text-muted hover:text-foreground"
                title="Renombrar torneo"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                  <path d="M2.695 14.763l-1.262 3.154a.5.5 0 00.65.65l3.155-1.262a4 4 0 001.343-.885L17.5 5.5a2.121 2.121 0 00-3-3L3.58 13.42a4 4 0 00-.885 1.343z" />
                </svg>
              </button>
            </div>
          )}
          <p className="text-sm text-muted">
            {playerOrder.length} jugadores &middot; {tournament.table_count} mesa
            {tournament.table_count > 1 ? "s" : ""} &middot;{" "}
            {rounds.length} rondas
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tournament.status !== "setup" && (
            <Link
              href={`/leaderboard/${id}`}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-surface"
            >
              Ver Tabla
            </Link>
          )}
          {rounds.length > 0 && !hasResults && (
            <button
              onClick={handleRegenerate}
              disabled={generating}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted hover:bg-surface hover:text-foreground"
            >
              {generating ? "Regenerando..." : "Regenerar Calendario"}
            </button>
          )}
          {tournament.status === "active" && completedGames === totalGames && totalGames > 0 && (
            <button
              onClick={handleComplete}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-background hover:opacity-90"
            >
              Finalizar Torneo
            </button>
          )}
        </div>
      </div>

      {/* ── Generate Schedule ────────────────────────────────────────── */}
      {(tournament.status === "setup" || rounds.length === 0) && (
        <div className="rounded-lg border border-border bg-surface p-6 text-center">
          <p className="mb-4 text-muted">
            {playerOrder.length} jugadores seleccionados. Genera los emparejamientos
            para comenzar.
          </p>
          {error && <p className="mb-3 text-sm text-danger">{error}</p>}
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-background hover:bg-primary-hover disabled:opacity-40"
          >
            {generating ? "Generando..." : "Generar Calendario"}
          </button>
        </div>
      )}

      {/* ── Progress bar ─────────────────────────────────────────────── */}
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

      {/* ── Rounds: what is left to play first, then finished ones ───── */}
      {pendingRounds.map(renderRound)}
      {finishedRounds.length > 0 && (
        <h2 className="text-lg font-bold">Rondas completadas</h2>
      )}
      {[...finishedRounds].reverse().map(renderRound)}

      {/* ── Player Numbering + Round Pairings ─────────────────────── */}
      {playerOrder.length > 0 && (
        <div className="rounded-lg border border-border bg-surface">
          <div className="border-b border-border px-4 py-3">
            <h2 className="font-semibold">Sorteo de Jugadores</h2>
          </div>
          <div className="grid gap-x-6 gap-y-1 px-4 py-3 sm:grid-cols-2 md:grid-cols-3">
            {playerOrder.map((pid, i) => (
              <div key={pid} className="flex items-center gap-2 text-sm">
                <span className="w-6 text-right font-mono text-muted">{i + 1}.</span>
                <span className="font-medium">{playerName(pid)}</span>
              </div>
            ))}
          </div>

          {!hasResults && (
            <div className="border-t border-border px-4 py-3 text-center">
              <Link
                href={`/admin/tournament/${id}/edit-players`}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                  <path d="M2.695 14.763l-1.262 3.154a.5.5 0 00.65.65l3.155-1.262a4 4 0 001.343-.885L17.5 5.5a2.121 2.121 0 00-3-3L3.58 13.42a4 4 0 00-.885 1.343z" />
                </svg>
                Editar Torneo
              </Link>
            </div>
          )}

          {rounds.length > 0 && (
            <>
              <div className="border-t border-border px-4 py-3">
                <h3 className="text-sm font-semibold">Emparejamientos por Ronda</h3>
              </div>
              <div className="grid gap-x-6 gap-y-1 px-4 pb-3 sm:grid-cols-2 md:grid-cols-3">
                {rounds.map((round) => (
                  <div key={round.id} className="text-sm">
                    <span className="font-mono text-muted">R{round.round_number}:</span>{" "}
                    {round.games.map((g, gi) => (
                      <span key={g.id}>
                        {gi > 0 && <span className="text-muted"> | </span>}
                        <span className="font-medium">
                          {playerNum(g.team1_player1)}-{playerNum(g.team1_player2)}
                        </span>
                        <span className="text-muted"> vs </span>
                        <span className="font-medium">
                          {playerNum(g.team2_player1)}-{playerNum(g.team2_player2)}
                        </span>
                      </span>
                    ))}
                    {round.byes.length > 0 && (
                      <span className="ml-1 text-xs text-muted">
                        (desc: {round.byes.map((b) => playerNum(b.player_id)).join(",")})
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Scorers ──────────────────────────────────────────────────── */}
      {tournament.status !== "completed" && scorerCandidates.length > 0 && (
        <div className="rounded-lg border border-border bg-surface">
          <div className="border-b border-border px-4 py-3">
            <h2 className="font-semibold">Anotadores</h2>
            <p className="text-xs text-muted">
              Marca a los jugadores que también pueden anotar resultados en este torneo, en cualquier mesa.
            </p>
          </div>
          <div className="grid gap-x-6 gap-y-1 px-4 py-3 sm:grid-cols-2 md:grid-cols-3">
            {scorerCandidates.map((p) => (
              <label key={p.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm sm:min-h-0 sm:py-1">
                <input
                  type="checkbox"
                  checked={scorerIds.includes(p.id)}
                  disabled={savingScorer}
                  onChange={(e) => handleToggleScorer(p.id, e.target.checked)}
                  className="h-5 w-5 accent-primary sm:h-4 sm:w-4"
                />
                <span className="font-medium">{p.name}</span>
              </label>
            ))}
          </div>
          {scorerError && <p className="px-4 pb-3 text-sm text-danger">{scorerError}</p>}
        </div>
      )}

      {/* ── Cancel: at the end, away from the buttons used every game ── */}
      <div className="border-t border-border pt-6 text-center">
        <button
          type="button"
          onClick={() => setShowCancelConfirm(true)}
          className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-2 text-sm font-medium text-danger hover:bg-danger/20 hover:border-danger transition"
        >
          Cancelar Torneo
        </button>
      </div>

      {/* ── Cancel Tournament Confirmation Modal ────────────────────── */}
      {showCancelConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-danger/40 bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-danger">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <h3 className="text-lg font-bold text-foreground">¿Cancelar y Eliminar Torneo?</h3>
            </div>
            <p className="text-sm text-muted">
              ¿Estás seguro de que deseas cancelar el torneo{" "}
              <strong className="text-foreground">&ldquo;{tournament.name}&rdquo;</strong>?
            </p>
            <div className="rounded-lg bg-danger/10 border border-danger/20 p-3 text-xs text-danger leading-relaxed">
              ⚠️ Esta acción eliminará permanentemente todos los emparejamientos, mesas, manos y resultados registrados de este torneo. No se puede deshacer.
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowCancelConfirm(false)}
                disabled={canceling}
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted hover:bg-surface-hover hover:text-foreground"
              >
                Volver
              </button>
              <button
                type="button"
                onClick={handleCancelTournament}
                disabled={canceling}
                className="rounded-lg bg-danger px-4 py-2 text-sm font-medium text-white hover:bg-danger/90 disabled:opacity-50"
              >
                {canceling ? "Cancelando..." : "Sí, Cancelar Torneo"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
