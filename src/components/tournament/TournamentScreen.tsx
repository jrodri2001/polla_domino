"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { completeTournament, generateTournamentSchedule, getTournamentData } from "@/lib/actions";
import { computeStandings } from "@/lib/tournament";
import type { RoundWithGames } from "@/lib/types";
import GameCard from "./GameCard";
import ProgressBar from "./ProgressBar";
import ScoreScreen from "./ScoreScreen";
import SettingsPanel from "./SettingsPanel";
import StandingsTable from "./StandingsTable";
import { useLiveUpdates } from "./useLiveUpdates";

export type TournamentData = NonNullable<Awaited<ReturnType<typeof getTournamentData>>>;

const TABS = [
  { id: "juegos", label: "Juegos" },
  { id: "tabla", label: "Tabla" },
  { id: "ajustes", label: "Ajustes" },
] as const;
type TabId = (typeof TABS)[number]["id"];

/** One tournament for everybody: games, table and, for admins, settings. */
export default function TournamentScreen({ initial }: { initial: TournamentData }) {
  const [data, setData] = useState(initial);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const params = useSearchParams();
  // True when the scoring screen was opened from here, so that closing it goes back.
  const openedHere = useRef(false);
  const lastRequest = useRef(0);

  const { tournament, players, handsMap, myPlayerId, canScore } = data;
  const id = tournament.id;
  const isAdmin = data.userRole === "admin";

  async function refresh() {
    const request = ++lastRequest.current;
    const next = await getTournamentData(id);
    // The tournament was cancelled while this screen was open.
    if (!next) return router.replace("/");
    // A slower, older answer must not replace a newer one.
    if (request === lastRequest.current) setData(next);
  }

  useLiveUpdates(id, () => {
    refresh().catch(() => {});
  });

  // Going back in the browser can bring an old copy of the page.
  useEffect(() => {
    let current = true;
    getTournamentData(id).then(
      (next) => {
        if (current && next && lastRequest.current === 0) setData(next);
      },
      () => {},
    );
    return () => {
      current = false;
    };
  }, [id]);

  const rounds: RoundWithGames[] = useMemo(
    () =>
      data.rounds.map((r) => ({
        ...r,
        games: data.games.filter((g) => g.round_id === r.id),
        byes: data.byes.filter((b) => b.round_id === r.id),
      })),
    [data],
  );
  const standings = useMemo(() => computeStandings(Object.values(data.players), data.games), [data]);

  const playerName = (pid: string) => players[pid]?.name ?? "?";
  const total = data.games.length;
  const done = data.games.filter((g) => g.status === "completed").length;
  // Any score counts, so a game being played is never wiped by regenerating.
  const hasResults = data.games.some((g) => g.team1_score != null);
  const isFinished = (r: RoundWithGames) => r.games.length > 0 && r.games.every((g) => g.status === "completed");
  const pending = rounds.filter((r) => !isFinished(r));
  const finished = rounds.filter(isFinished).reverse();

  const tabs = TABS.filter((t) => t.id !== "ajustes" || isAdmin);
  const fallback: TabId = tournament.status === "completed" ? "tabla" : "juegos";
  const tab = tabs.find((t) => t.id === params.get("tab"))?.id ?? fallback;
  const scoring = canScore ? data.games.find((g) => g.id === params.get("juego")) : undefined;

  function url(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    return `?${next}`;
  }

  function openGame(gameId: string) {
    openedHere.current = true;
    window.history.pushState(null, "", url({ juego: gameId }));
  }

  function closeGame() {
    if (openedHere.current) {
      openedHere.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", url({ juego: null }));
    }
  }

  async function generate() {
    setGenerating(true);
    setError("");
    const res = await generateTournamentSchedule(id);
    if (res.error) setError(res.error);
    await refresh();
    setGenerating(false);
  }

  async function regenerate() {
    if (!confirm("Se borrarán todos los emparejamientos actuales y se generarán nuevos. ¿Continuar?")) return;
    await generate();
  }

  async function finish() {
    if (!confirm("¿Finalizar el torneo? Los anotadores ya no podrán cambiar resultados.")) return;
    setError("");
    const res = await completeTournament(id);
    if (res.error) setError(res.error);
    await refresh();
  }

  function renderRound(round: RoundWithGames) {
    return (
      <section key={round.id} className="space-y-2.5">
        <div>
          <h2 className="font-semibold">Ronda {round.round_number}</h2>
          {round.byes.length > 0 && (
            <p className="text-xs text-muted">
              {isFinished(round) ? "Descansaron" : "Descansan"}: {round.byes.map((b) => playerName(b.player_id)).join(", ")}
            </p>
          )}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {round.games.map((g) => (
            <GameCard
              key={g.id}
              game={g}
              hands={handsMap[g.id] ?? []}
              playerName={playerName}
              myPlayerId={myPlayerId}
              onScore={canScore ? () => openGame(g.id) : undefined}
            />
          ))}
        </div>
      </section>
    );
  }

  const summary =
    tournament.status === "completed"
      ? `Finalizado · ${total} juegos`
      : total === 0
        ? `${data.playerOrder.length} jugadores · ${tournament.table_count} mesa${tournament.table_count > 1 ? "s" : ""}`
        : `Ronda ${(pending[0] ?? rounds[rounds.length - 1]).round_number} de ${rounds.length} · ${done} de ${total} juegos`;

  return (
    <div className="space-y-5">
      <header className="space-y-2.5">
        <h1 className="break-words text-2xl font-bold">{tournament.name}</h1>
        <p className="text-sm text-muted">{summary}</p>
        {total > 0 && <ProgressBar done={done} total={total} />}
      </header>

      <nav aria-label="Secciones del torneo" className="flex gap-1 rounded-xl bg-surface p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={tab === t.id ? "page" : undefined}
            onClick={() => window.history.replaceState(null, "", url({ tab: t.id }))}
            className={`min-h-11 flex-1 rounded-lg text-sm font-semibold ${
              tab === t.id ? "bg-primary text-background" : "text-muted hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {tab === "juegos" && (
        <div className="space-y-6">
          {total === 0 &&
            (isAdmin ? (
              <div className="rounded-xl border border-border bg-surface p-6 text-center">
                <p className="mb-4 text-muted">
                  {data.playerOrder.length} jugadores seleccionados. Genera los emparejamientos para comenzar. La app
                  elige al azar quién sale en cada juego.
                </p>
                <button
                  type="button"
                  onClick={generate}
                  disabled={generating}
                  className="min-h-12 rounded-xl bg-primary px-6 font-semibold text-background hover:bg-primary-hover disabled:opacity-40"
                >
                  {generating ? "Generando..." : "Generar calendario"}
                </button>
              </div>
            ) : (
              <p className="text-muted">Todavía no hay juegos.</p>
            ))}

          {isAdmin && tournament.status === "active" && total > 0 && done === total && (
            <div className="rounded-xl border border-accent/50 bg-accent/10 p-4 text-center">
              <p className="mb-3 text-sm">Ya se jugaron todos los juegos.</p>
              <button type="button" onClick={finish} className="min-h-12 rounded-xl bg-accent px-6 font-semibold text-background hover:opacity-90">
                Finalizar torneo
              </button>
            </div>
          )}

          {pending.map(renderRound)}
          {pending.length > 0 && finished.length > 0 && (
            <h2 className="border-t border-border pt-5 text-lg font-bold">Rondas completadas</h2>
          )}
          {finished.map(renderRound)}
        </div>
      )}

      {tab === "tabla" && <StandingsTable standings={standings} myPlayerId={myPlayerId} />}

      {tab === "ajustes" && (
        <SettingsPanel
          tournament={tournament}
          players={players}
          playerOrder={data.playerOrder}
          rounds={rounds}
          scorerIds={data.scorerIds}
          hasResults={hasResults}
          generating={generating}
          onRegenerate={regenerate}
          onChange={refresh}
        />
      )}

      {scoring && (
        <ScoreScreen
          key={scoring.id}
          game={scoring}
          roundNumber={rounds.find((r) => r.id === scoring.round_id)?.round_number ?? 0}
          hands={handsMap[scoring.id] ?? []}
          playerName={playerName}
          onChange={refresh}
          onClose={closeGame}
        />
      )}
    </div>
  );
}
