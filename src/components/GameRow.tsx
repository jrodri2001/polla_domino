"use client";

import { useState } from "react";
import {
  addHandScore,
  updateHandScore,
  removeLastHand,
  updateGameScore,
  resetGameScore,
  setSalidor,
} from "@/lib/actions";
import type { Game, Hand } from "@/lib/types";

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

  const total1 = game.team1_score ?? 0;
  const total2 = game.team2_score ?? 0;
  const isDone = game.status === "completed";
  const hasHands = hands.length > 0;

  async function handleSalidorClick(pid: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (savingSalidor || isDone) return;
    setSavingSalidor(true);
    await setSalidor(game.id, game.salidor_player_id === pid ? null : pid);
    setSavingSalidor(false);
    onSave();
  }

  function renderName(pid: string, winHighlight: boolean) {
    const isSalidor = game.salidor_player_id === pid;
    const canClick = !isDone && !savingSalidor;
    return (
      <span
        key={pid}
        onClick={canClick ? (ev: React.MouseEvent) => handleSalidorClick(pid, ev) : undefined}
        className={[
          canClick ? "cursor-pointer hover:text-accent" : "",
          isSalidor ? "underline decoration-amber-400 decoration-2 underline-offset-4" : "",
          winHighlight ? "text-primary" : "",
        ].filter(Boolean).join(" ")}
        title={canClick ? (isSalidor ? "Quitar como salidor" : "Marcar como salidor") : undefined}
      >
        {playerName(pid)}
      </span>
    );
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
      {/* ── Clickable header (always visible) ──────────────────────── */}
      <div
        className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left hover:bg-surface-hover/50"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted">Mesa {game.table_number}</span>
            {isDone && (
              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                Completado
              </span>
            )}
            {game.status === "in_progress" && (
              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-accent">
                En juego · {hands.length} mano{hands.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-sm sm:gap-3">
            <span className="min-w-0 flex-1 text-right font-medium">
              {renderName(game.team1_player1, isDone && total1 > total2)}{" & "}
              {renderName(game.team1_player2, isDone && total1 > total2)}
            </span>
            <span
              className={`shrink-0 rounded px-2.5 py-0.5 font-mono text-sm font-semibold ${
                isDone
                  ? "bg-primary/10 text-primary"
                  : hasHands
                    ? "bg-accent/10 text-accent"
                    : "bg-surface-hover text-muted"
              }`}
            >
              {total1} - {total2}
            </span>
            <span className="min-w-0 flex-1 font-medium">
              {renderName(game.team2_player1, isDone && total2 > total1)}{" & "}
              {renderName(game.team2_player2, isDone && total2 > total1)}
            </span>
          </div>
        </div>
        {/* Chevron */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className={`mt-1 h-4 w-4 shrink-0 text-muted transition-transform ${expanded ? "rotate-180" : ""}`}
        >
          <path
            fillRule="evenodd"
            d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </div>

      {/* ── Collapsible body ───────────────────────────────────────── */}
      {expanded && (
        <div className="border-t border-border/50 px-4 pb-4 pt-3">
          {/* Salidor hint */}
          {!isDone && !game.salidor_player_id && (
            <p className="mb-3 text-xs text-muted">
              Toca un nombre para marcar el salidor
            </p>
          )}

          {/* Hand history with inline editing */}
          {hasHands && (
            <div className="mb-3 space-y-1">
              {hands.map((h) => (
                <HandRow key={h.id} hand={h} onSave={onSave} />
              ))}
            </div>
          )}

          {/* ── Scoring controls (game not done) ──────────────────── */}
          {!isDone && (
            <>
              {/* Add hand */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <input
                  type="number"
                  min={0}
                  placeholder="0"
                  value={s1}
                  onChange={(e) => { setS1(e.target.value); if (parseInt(e.target.value, 10) > 0) setS2(""); }}
                  onKeyDown={(e) => e.key === "Enter" && handleAddHand()}
                  className="w-16 rounded border border-border bg-background px-2 py-1.5 text-center text-sm focus:border-primary focus:outline-none"
                />
                <span className="text-xs text-muted">-</span>
                <input
                  type="number"
                  min={0}
                  placeholder="0"
                  value={s2}
                  onChange={(e) => { setS2(e.target.value); if (parseInt(e.target.value, 10) > 0) setS1(""); }}
                  onKeyDown={(e) => e.key === "Enter" && handleAddHand()}
                  className="w-16 rounded border border-border bg-background px-2 py-1.5 text-center text-sm focus:border-primary focus:outline-none"
                />
                <button
                  onClick={handleAddHand}
                  disabled={saving}
                  className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-background hover:bg-primary-hover disabled:opacity-40"
                >
                  {saving ? "..." : "+ Mano"}
                </button>
                {hasHands && (
                  <button
                    onClick={handleUndo}
                    disabled={undoing}
                    className="rounded border border-border px-2 py-1.5 text-xs text-muted hover:border-danger hover:text-danger disabled:opacity-40"
                    title="Deshacer última mano"
                  >
                    {undoing ? "..." : "↩"}
                  </button>
                )}
              </div>

              {/* Separator */}
              <div className="my-3 flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-[10px] uppercase tracking-wider text-muted">o resultado final</span>
                <div className="h-px flex-1 bg-border" />
              </div>

              {/* Direct final score */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <input
                  type="number"
                  min={0}
                  placeholder="Eq. 1"
                  value={f1}
                  onChange={(e) => setF1(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleFinalScore()}
                  className="w-20 rounded border border-border bg-background px-2 py-1.5 text-center text-sm focus:border-primary focus:outline-none"
                />
                <span className="text-xs text-muted">-</span>
                <input
                  type="number"
                  min={0}
                  placeholder="Eq. 2"
                  value={f2}
                  onChange={(e) => setF2(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleFinalScore()}
                  className="w-20 rounded border border-border bg-background px-2 py-1.5 text-center text-sm focus:border-primary focus:outline-none"
                />
                <button
                  onClick={handleFinalScore}
                  disabled={savingFinal}
                  className="rounded border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover hover:text-foreground disabled:opacity-40"
                >
                  {savingFinal ? "..." : "Guardar Final"}
                </button>
              </div>
            </>
          )}

          {/* ── Undo / revert on completed game ─────────────────── */}
          {isDone && hasHands && (
            <div className="mt-1 text-center">
              <button
                onClick={handleUndo}
                disabled={undoing}
                className="text-xs text-muted hover:text-danger disabled:opacity-40"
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
                className="text-xs text-muted hover:text-danger disabled:opacity-40"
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
          min={0}
          value={p1}
          onChange={(e) => { setP1(e.target.value); if (parseInt(e.target.value, 10) > 0) setP2("0"); }}
          onKeyDown={(e) => e.key === "Enter" && handleSave()}
          autoFocus
          className="w-14 rounded border border-primary bg-background px-1.5 py-1 text-center font-mono focus:outline-none"
        />
        <input
          type="number"
          min={0}
          value={p2}
          onChange={(e) => { setP2(e.target.value); if (parseInt(e.target.value, 10) > 0) setP1("0"); }}
          onKeyDown={(e) => e.key === "Enter" && handleSave()}
          className="w-14 rounded border border-primary bg-background px-1.5 py-1 text-center font-mono focus:outline-none"
        />
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded bg-primary px-2 py-1 text-xs font-medium text-background disabled:opacity-40"
        >
          {saving ? "..." : "✓"}
        </button>
        <button
          onClick={() => {
            setP1(hand.team1_points.toString());
            setP2(hand.team2_points.toString());
            setEditing(false);
          }}
          className="rounded px-2 py-1 text-xs text-muted hover:text-foreground"
        >
          ✕
        </button>
      </div>
    );
  }

  return (
    <div className="group flex items-center justify-center gap-4 text-xs text-muted">
      <span className="w-8 text-right font-mono">M{hand.hand_number}</span>
      <span className={`w-10 text-right font-mono ${hand.team1_points > 0 ? "font-semibold text-foreground" : ""}`}>
        +{hand.team1_points}
      </span>
      <span className={`w-10 font-mono ${hand.team2_points > 0 ? "font-semibold text-foreground" : ""}`}>
        +{hand.team2_points}
      </span>
      <button
        onClick={() => setEditing(true)}
        className="invisible rounded p-0.5 text-muted hover:text-foreground group-hover:visible pointer-coarse:visible"
        title="Editar mano"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="h-3 w-3">
          <path d="M13.488 2.513a1.75 1.75 0 0 0-2.475 0L3.22 10.303a1 1 0 0 0-.26.442l-.782 2.86a.25.25 0 0 0 .305.305l2.86-.782a1 1 0 0 0 .442-.26l7.79-7.793a1.75 1.75 0 0 0 0-2.475l-.087-.087Z" />
        </svg>
      </button>
    </div>
  );
}
