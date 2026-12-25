"use client";

import { useState } from "react";
import GameHeader from "@/components/GameHeader";
import {
  addHandScore,
  updateHandScore,
  removeLastHand,
  updateGameScore,
  resetGameScore,
  setSalidor,
  redrawSalidor,
} from "@/lib/actions";
import type { Game, Hand } from "@/lib/types";

// 16px or more: iPhones zoom the page in when you focus a field with smaller text.
const scoreInput =
  "h-12 w-full min-w-0 rounded-lg border border-border bg-background px-2 text-center font-mono text-xl focus:border-primary focus:outline-none";

// ── Game Row — collapsible card with hand-by-hand + direct scoring ──────────

export default function GameRow({
  game,
  hands,
  playerName,
  onSave,
}: {
  game: Game;
  hands: Hand[];
  playerName: (id: string) => string;
  onSave: () => void;
}) {
  const [expanded, setExpanded] = useState(game.status === "in_progress");
  // Hand-by-hand inputs
  const [s1, setS1] = useState("");
  const [s2, setS2] = useState("");
  const [saving, setSaving] = useState(false);
  const [undoing, setUndoing] = useState(false);
  // Final score inputs
  const [f1, setF1] = useState("");
  const [f2, setF2] = useState("");
  const [savingFinal, setSavingFinal] = useState(false);

  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState("");
  const [savingSalidor, setSavingSalidor] = useState(false);
  const [choosingSalidor, setChoosingSalidor] = useState(false);

  const isDone = game.status === "completed";
  const hasHands = hands.length > 0;

  const team1 = [game.team1_player1, game.team1_player2];
  const team2 = [game.team2_player1, game.team2_player2];
  const teamName = (team: string[]) => team.map(playerName).join(" y ");
  const pickingSalidor = choosingSalidor || !game.salidor_player_id;

  async function saveSalidor(save: () => Promise<{ error?: string }>) {
    setSavingSalidor(true);
    setError("");
    const res = await save();
    if (res.error) setError(res.error);
    setSavingSalidor(false);
    setChoosingSalidor(false);
    onSave();
  }

  async function handleAddHand() {
    if (s1 === "" && s2 === "") return;
    const p1 = parseInt(s1, 10) || 0;
    const p2 = parseInt(s2, 10) || 0;
    setSaving(true);
    setError("");
    const res = await addHandScore(game.id, p1, p2);
    if (res.error) setError(res.error);
    setS1("");
    setS2("");
    setSaving(false);
    onSave();
  }

  async function handleUndo() {
    setUndoing(true);
    setError("");
    const res = await removeLastHand(game.id);
    if (res.error) setError(res.error);
    setUndoing(false);
    onSave();
  }

  async function handleFinalScore() {
    const v1 = parseInt(f1, 10);
    const v2 = parseInt(f2, 10);
    if (isNaN(v1) || isNaN(v2)) return;
    if (hasHands && !confirm("Esto reemplazará las manos registradas con el resultado final. ¿Continuar?")) return;
    setSavingFinal(true);
    setError("");
    const res = await updateGameScore(game.id, v1, v2);
    if (res.error) setError(res.error);
    setF1("");
    setF2("");
    setSavingFinal(false);
    onSave();
  }

  return (
    <div>
      <GameHeader
        game={game}
        handCount={hands.length}
        playerName={playerName}
        expanded={expanded}
        onToggle={() => setExpanded((v) => !v)}
      />

      {/* ── Collapsible body ───────────────────────────────────────── */}
      {expanded && (
        <div className="mx-auto max-w-md border-t border-border/50 px-3 pb-4 pt-3 sm:px-4">
          {/* Salidor: drawn with the schedule, but the table can change it */}
          {!isDone && !pickingSalidor && (
            <div className="mb-3 flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0 text-muted">
                Sale <span className="font-semibold text-accent">{playerName(game.salidor_player_id!)}</span>
              </span>
              <button
                type="button"
                onClick={() => setChoosingSalidor(true)}
                className="min-h-10 shrink-0 px-2 text-xs text-muted underline underline-offset-4 hover:text-foreground"
              >
                Cambiar salidor
              </button>
            </div>
          )}
          {!isDone && pickingSalidor && (
            <div className="mb-4 space-y-2">
              <p className="text-xs text-muted">¿Quién sale?</p>
              <div className="grid grid-cols-2 gap-2">
                {[team1[0], team2[0], team1[1], team2[1]].map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    disabled={savingSalidor}
                    onClick={() => saveSalidor(() => setSalidor(game.id, pid))}
                    className={`min-h-11 rounded-lg border px-2 py-1.5 text-sm font-medium disabled:opacity-40 ${
                      game.salidor_player_id === pid
                        ? "border-accent bg-accent/10 text-accent"
                        : "border-border hover:bg-surface-hover"
                    }`}
                  >
                    {playerName(pid)}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={savingSalidor}
                  onClick={() => saveSalidor(() => redrawSalidor(game.id))}
                  className="min-h-11 flex-1 rounded-lg border border-accent/50 px-3 text-sm font-medium text-accent hover:bg-accent/10 disabled:opacity-40"
                >
                  Elegir al azar
                </button>
                {choosingSalidor && (
                  <button
                    type="button"
                    onClick={() => setChoosingSalidor(false)}
                    className="min-h-11 rounded-lg px-3 text-sm text-muted hover:text-foreground"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Hand history with inline editing */}
          {hasHands && (
            <div className="mb-3">
              {hands.map((h) => (
                <HandRow key={h.id} hand={h} onSave={onSave} />
              ))}
            </div>
          )}

          {/* ── Scoring controls (game not done) ──────────────────── */}
          {!isDone && (
            <>
              {/* Which column belongs to which team */}
              <div className="mb-1.5 grid grid-cols-2 gap-3 text-center text-xs text-muted">
                <span>{teamName(team1)}</span>
                <span>{teamName(team2)}</span>
              </div>

              {/* Add hand */}
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="0"
                  aria-label={`Puntos de la mano para ${teamName(team1)}`}
                  value={s1}
                  onChange={(e) => { setS1(e.target.value); if (parseInt(e.target.value, 10) > 0) setS2(""); }}
                  onKeyDown={(e) => e.key === "Enter" && handleAddHand()}
                  className={scoreInput}
                />
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="0"
                  aria-label={`Puntos de la mano para ${teamName(team2)}`}
                  value={s2}
                  onChange={(e) => { setS2(e.target.value); if (parseInt(e.target.value, 10) > 0) setS1(""); }}
                  onKeyDown={(e) => e.key === "Enter" && handleAddHand()}
                  className={scoreInput}
                />
              </div>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={handleAddHand}
                  disabled={saving || (s1 === "" && s2 === "")}
                  className="min-h-12 flex-1 rounded-lg bg-primary px-3 text-sm font-semibold text-background hover:bg-primary-hover disabled:opacity-40"
                >
                  {saving ? "Guardando..." : "Anotar mano"}
                </button>
                {hasHands && (
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={undoing}
                    className="min-h-12 rounded-lg border border-border px-3 text-sm text-muted hover:border-danger hover:text-danger disabled:opacity-40"
                  >
                    {undoing ? "..." : "↩ Deshacer"}
                  </button>
                )}
              </div>

              {/* Separator */}
              <div className="my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs text-muted">o pon el resultado final</span>
                <div className="h-px flex-1 bg-border" />
              </div>

              {/* Direct final score */}
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="Final"
                  aria-label={`Resultado final de ${teamName(team1)}`}
                  value={f1}
                  onChange={(e) => setF1(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleFinalScore()}
                  className={scoreInput}
                />
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="Final"
                  aria-label={`Resultado final de ${teamName(team2)}`}
                  value={f2}
                  onChange={(e) => setF2(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleFinalScore()}
                  className={scoreInput}
                />
              </div>
              <button
                type="button"
                onClick={handleFinalScore}
                disabled={savingFinal || f1 === "" || f2 === ""}
                className="mt-2 min-h-12 w-full rounded-lg border border-border px-3 text-sm font-medium hover:bg-surface-hover disabled:text-muted disabled:opacity-60"
              >
                {savingFinal ? "Guardando..." : "Guardar resultado final"}
              </button>
            </>
          )}

          {/* ── Undo / revert on completed game ─────────────────── */}
          {isDone && hasHands && (
            <div className="mt-1 text-center">
              <button
                onClick={handleUndo}
                disabled={undoing}
                className="min-h-11 px-4 text-sm text-muted hover:text-danger disabled:opacity-40"
              >
                {undoing ? "Deshaciendo..." : "↩ Deshacer última mano"}
              </button>
            </div>
          )}
          {isDone && !hasHands && (
            <div className="text-center">
              <button
                onClick={async () => {
                  setResetting(true);
                  setError("");
                  const res = await resetGameScore(game.id);
                  if (res.error) setError(res.error);
                  setResetting(false);
                  onSave();
                }}
                disabled={resetting}
                className="min-h-11 px-4 text-sm text-muted hover:text-danger disabled:opacity-40"
              >
                {resetting ? "Revirtiendo..." : "↩ Revertir resultado"}
              </button>
            </div>
          )}

          {error && <p className="mt-2 text-center text-xs text-danger">{error}</p>}
        </div>
      )}
    </div>
  );
}

// ── Individual hand row with inline editing ─────────────────────────────────

function HandRow({
  hand,
  onSave,
}: {
  hand: Hand;
  onSave: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [p1, setP1] = useState(hand.team1_points.toString());
  const [p2, setP2] = useState(hand.team2_points.toString());
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const v1 = parseInt(p1, 10) || 0;
    const v2 = parseInt(p2, 10) || 0;
    setSaving(true);
    await updateHandScore(hand.id, v1, v2);
    setEditing(false);
    setSaving(false);
    onSave();
  }

  if (editing) {
    return (
      <div className="flex items-center justify-center gap-2 text-xs">
        <span className="w-8 text-right font-mono text-muted">M{hand.hand_number}</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={p1}
          onChange={(e) => { setP1(e.target.value); if (parseInt(e.target.value, 10) > 0) setP2("0"); }}
          onKeyDown={(e) => e.key === "Enter" && handleSave()}
          autoFocus
          className="h-11 w-16 rounded-lg border border-primary bg-background px-1.5 text-center font-mono text-base focus:outline-none"
        />
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={p2}
          onChange={(e) => { setP2(e.target.value); if (parseInt(e.target.value, 10) > 0) setP1("0"); }}
          onKeyDown={(e) => e.key === "Enter" && handleSave()}
          className="h-11 w-16 rounded-lg border border-primary bg-background px-1.5 text-center font-mono text-base focus:outline-none"
        />
        <button
          onClick={handleSave}
          disabled={saving}
          aria-label="Guardar mano"
          className="h-11 w-11 rounded-lg bg-primary text-sm font-medium text-background disabled:opacity-40"
        >
          {saving ? "..." : "✓"}
        </button>
        <button
          onClick={() => {
            setP1(hand.team1_points.toString());
            setP2(hand.team2_points.toString());
            setEditing(false);
          }}
          aria-label="Cancelar"
          className="h-11 w-9 rounded-lg text-sm text-muted hover:text-foreground"
        >
          ✕
        </button>
      </div>
    );
  }

  return (
    <div className="group flex items-center justify-center gap-4 text-sm text-muted">
      <span className="w-8 text-right font-mono">M{hand.hand_number}</span>
      <span className={`w-10 text-right font-mono ${hand.team1_points > 0 ? "font-semibold text-foreground" : ""}`}>
        +{hand.team1_points}
      </span>
      <span className={`w-10 font-mono ${hand.team2_points > 0 ? "font-semibold text-foreground" : ""}`}>
        +{hand.team2_points}
      </span>
      <button
        onClick={() => setEditing(true)}
        className="flex h-9 w-9 items-center justify-center rounded text-muted hover:text-foreground"
        aria-label={`Editar mano ${hand.hand_number}`}
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="h-3.5 w-3.5">
          <path d="M13.488 2.513a1.75 1.75 0 0 0-2.475 0L3.22 10.303a1 1 0 0 0-.26.442l-.782 2.86a.25.25 0 0 0 .305.305l2.86-.782a1 1 0 0 0 .442-.26l7.79-7.793a1.75 1.75 0 0 0 0-2.475l-.087-.087Z" />
        </svg>
      </button>
    </div>
  );
}
