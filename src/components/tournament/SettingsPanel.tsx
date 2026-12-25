"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteTournament, renameTournament, setTournamentScorer } from "@/lib/actions";
import type { Player, RoundWithGames, Tournament } from "@/lib/types";

const box = "rounded-xl border border-border bg-surface";
const boxHead = "border-b border-border px-4 py-3";
const names = "grid gap-x-6 gap-y-1 px-4 py-3 sm:grid-cols-2 md:grid-cols-3";
const button = "inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-surface-hover disabled:opacity-40";

/** Everything an admin sets up once, kept apart from the buttons used every game. */
export default function SettingsPanel({
  tournament,
  players,
  playerOrder,
  rounds,
  scorerIds,
  hasResults,
  generating,
  onRegenerate,
  onChange,
}: {
  tournament: Tournament;
  players: Record<string, Player>;
  playerOrder: string[];
  rounds: RoundWithGames[];
  scorerIds: string[];
  hasResults: boolean;
  generating: boolean;
  onRegenerate: () => void;
  onChange: () => Promise<void>;
}) {
  const router = useRouter();
  const [name, setName] = useState(tournament.name);
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState("");
  const [savingScorer, setSavingScorer] = useState(false);
  const [scorerError, setScorerError] = useState("");
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [canceling, setCanceling] = useState(false);

  const num = (pid: string) => playerOrder.indexOf(pid) + 1 || "?";
  const nameChanged = name.trim() !== "" && name.trim() !== tournament.name;
  // Admins can already enter scores, and inactive players can't sign in.
  const candidates = playerOrder
    .map((pid) => players[pid])
    .filter((p): p is Player => !!p && p.active && p.role !== "admin");

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    if (!nameChanged || savingName) return;
    setSavingName(true);
    setNameError("");
    const res = await renameTournament(tournament.id, name);
    if (res.error) setNameError(res.error);
    await onChange();
    setSavingName(false);
  }

  async function toggleScorer(playerId: string, allowed: boolean) {
    setSavingScorer(true);
    setScorerError("");
    const res = await setTournamentScorer(tournament.id, playerId, allowed);
    if (res.error) setScorerError(res.error);
    await onChange();
    setSavingScorer(false);
  }

  async function cancelTournament() {
    setCanceling(true);
    const res = await deleteTournament(tournament.id);
    if (res.error) {
      alert(res.error);
      setCanceling(false);
      setConfirmingCancel(false);
    } else {
      router.push("/");
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={saveName} className={`${box} space-y-2 p-4`}>
        <label htmlFor="tournament-name" className="block font-semibold">Nombre del torneo</label>
        <div className="flex gap-2">
          <input
            id="tournament-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-base focus:border-primary focus:outline-none"
          />
          <button type="submit" disabled={!nameChanged || savingName} className={button}>
            {savingName ? "Guardando..." : "Guardar"}
          </button>
        </div>
        {nameError && <p className="text-sm text-danger">{nameError}</p>}
      </form>

      {tournament.status !== "completed" && candidates.length > 0 && (
        <section className={box}>
          <div className={boxHead}>
            <h2 className="font-semibold">Anotadores</h2>
            <p className="text-xs text-muted">
              Marca a los jugadores que también pueden anotar resultados en este torneo, en cualquier mesa.
            </p>
          </div>
          <div className={names}>
            {candidates.map((p) => (
              <label key={p.id} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={scorerIds.includes(p.id)}
                  disabled={savingScorer}
                  onChange={(e) => toggleScorer(p.id, e.target.checked)}
                  className="h-5 w-5 accent-primary"
                />
                <span className="font-medium">{p.name}</span>
              </label>
            ))}
          </div>
          {scorerError && <p className="px-4 pb-3 text-sm text-danger">{scorerError}</p>}
        </section>
      )}

      {playerOrder.length > 0 && (
        <section className={box}>
          <div className={boxHead}>
            <h2 className="font-semibold">Sorteo de jugadores</h2>
          </div>
          <ol className={names}>
            {playerOrder.map((pid, i) => (
              <li key={pid} className="flex gap-2 text-sm">
                <span className="w-6 text-right font-mono text-muted">{i + 1}.</span>
                <span className="font-medium">{players[pid]?.name ?? "?"}</span>
              </li>
            ))}
          </ol>
          {rounds.length > 0 && (
            <>
              <h3 className="border-t border-border px-4 pt-3 text-sm font-semibold">Emparejamientos por ronda</h3>
              <div className={names}>
                {rounds.map((r) => (
                  <p key={r.id} className="text-sm">
                    <span className="font-mono text-muted">R{r.round_number}:</span>{" "}
                    {r.games
                      .map((g) => `${num(g.team1_player1)}-${num(g.team1_player2)} vs ${num(g.team2_player1)}-${num(g.team2_player2)}`)
                      .join(" | ")}
                    {r.byes.length > 0 && (
                      <span className="ml-1 text-xs text-muted">(desc: {r.byes.map((b) => num(b.player_id)).join(", ")})</span>
                    )}
                  </p>
                ))}
              </div>
            </>
          )}
          {!hasResults && (
            <div className="flex flex-wrap gap-2 border-t border-border p-4">
              <Link href={`/admin/tournament/${tournament.id}/edit-players`} className={button}>
                Editar jugadores y mesas
              </Link>
              {rounds.length > 0 && (
                <button type="button" onClick={onRegenerate} disabled={generating} className={button}>
                  {generating ? "Regenerando..." : "Regenerar calendario"}
                </button>
              )}
            </div>
          )}
        </section>
      )}

      <section className="rounded-xl border border-danger/40 p-4">
        {confirmingCancel ? (
          <div role="alertdialog" aria-label="Cancelar torneo" className="space-y-3">
            <p className="font-semibold">¿Cancelar y eliminar &ldquo;{tournament.name}&rdquo;?</p>
            <p className="text-sm text-danger">
              Se borrarán para siempre sus emparejamientos, manos y resultados. No se puede deshacer.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setConfirmingCancel(false)} disabled={canceling} className={button}>
                Volver
              </button>
              <button
                type="button"
                onClick={cancelTournament}
                disabled={canceling}
                className="min-h-11 rounded-lg bg-danger px-4 text-sm font-medium text-white hover:bg-danger/90 disabled:opacity-50"
              >
                {canceling ? "Cancelando..." : "Sí, cancelar torneo"}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmingCancel(true)} className="min-h-11 text-sm font-medium text-danger hover:underline">
            Cancelar torneo
          </button>
        )}
      </section>
    </div>
  );
}
