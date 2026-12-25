"use client";

import { useEffect, useState } from "react";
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

type Team = 0 | 1;
/** What the number pad is filling in. */
type Mode = { kind: "hand" } | { kind: "edit"; hand: Hand } | { kind: "final" } | { kind: "salidor" };

const link = "min-h-11 px-3 text-sm text-muted hover:text-foreground disabled:opacity-40";
// Keeps the focus where it was, so that Enter saves instead of pressing the last button again.
const keepFocus = (e: React.MouseEvent) => e.preventDefault();

/**
 * iPhone Safari drops clicks when taps come close together, as they do on a
 * number pad, so touch and mouse act as soon as the finger lifts. A click with
 * no pointer behind it (detail 0) comes from the keyboard or a screen reader.
 */
function onTap(action: () => void) {
  return {
    onPointerUp: (e: React.PointerEvent) => {
      if (e.button === 0) action();
    },
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0) action();
    },
  };
}

/** Full-screen scoring for one table, with its own number pad so no keyboard opens. */
export default function ScoreScreen({
  game,
  roundNumber,
  hands,
  playerName,
  onChange,
  onClose,
}: {
  game: Game;
  roundNumber: number;
  hands: Hand[];
  playerName: (id: string) => string;
  onChange: () => Promise<void>;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<Mode>({ kind: "hand" });
  const [team, setTeam] = useState<Team | null>(null);
  const [points, setPoints] = useState("");
  const [finals, setFinals] = useState<[string, string]>(["", ""]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isDone = game.status === "completed";
  const isFinal = mode.kind === "final";
  const teams: [string[], string[]] = [
    [game.team1_player1, game.team1_player2],
    [game.team2_player1, game.team2_player2],
  ];
  const totals = [game.team1_score ?? 0, game.team2_score ?? 0];
  const teamName = (t: Team) => teams[t].map(playerName).join(" y ");
  const showPad = mode.kind === "edit" || isFinal || (mode.kind === "hand" && !isDone);
  const typed = isFinal ? (team === null ? "" : finals[team]) : points;
  const canSave = !saving && (isFinal ? finals[0] !== "" && finals[1] !== "" : team !== null && points !== "");

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  function go(next: Mode) {
    setMode(next);
    setError("");
    setFinals(["", ""]);
    if (next.kind === "edit") {
      const { team1_points: p1, team2_points: p2 } = next.hand;
      setTeam(p2 > p1 ? 1 : 0);
      setPoints(String(Math.max(p1, p2)));
    } else {
      setTeam(next.kind === "final" ? 0 : null);
      setPoints("");
    }
  }

  async function run(action: () => Promise<{ error?: string }>) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await action();
      if (res.error) {
        setError(res.error);
      } else {
        await onChange();
        go({ kind: "hand" });
      }
    } catch {
      setError("No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
    }
    setSaving(false);
  }

  function save() {
    if (!canSave) return;
    if (isFinal) {
      if (hands.length > 0 && !confirm("Esto reemplazará las manos anotadas con el resultado final. ¿Continuar?")) return;
      run(() => updateGameScore(game.id, Number(finals[0]), Number(finals[1])));
      return;
    }
    const p1 = team === 0 ? Number(points) : 0;
    const p2 = team === 1 ? Number(points) : 0;
    run(() => (mode.kind === "edit" ? updateHandScore(mode.hand.id, p1, p2) : addHandScore(game.id, p1, p2)));
  }

  function type(key: string) {
    const next = key === "del" ? typed.slice(0, -1) : String(Number(typed + key)).slice(0, 3);
    if (!isFinal) setPoints(next);
    else if (team !== null) setFinals(team === 0 ? [next, finals[1]] : [finals[0], next]);
  }

  // Computers can use the keyboard: digits, arrows to pick the team, Enter to save.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") return onClose();
      if (!showPad || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) type(e.key);
      else if (e.key === "Backspace") type("del");
      else if (e.key === "ArrowLeft") setTeam(0);
      else if (e.key === "ArrowRight") setTeam(1);
      else if (e.key === "Enter" && !(e.target as HTMLElement).closest("button")) save();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function tile(t: Team) {
    const selected = showPad && team === t;
    const won = isDone && totals[t] > totals[t === 0 ? 1 : 0];
    const hint = isFinal ? "Resultado final" : selected ? "Ganó la mano" : "Tocar si ganó";
    return (
      <button
        type="button"
        disabled={!showPad}
        aria-pressed={showPad ? selected : undefined}
        onMouseDown={keepFocus}
        {...onTap(() => setTeam(t))}
        className={`min-w-0 flex-1 touch-manipulation select-none rounded-2xl border-2 bg-surface px-2 py-2.5 text-center ${selected ? "border-primary" : "border-border"}`}
      >
        <span className="block break-words text-sm font-medium leading-tight">
          {teams[t].map((pid) => (
            <span key={pid} className="block">{playerName(pid)}</span>
          ))}
        </span>
        <span className={`block text-5xl [@media(max-height:620px)]:text-3xl font-bold leading-tight tabular-nums ${selected || won ? "text-primary" : ""}`}>
          {isFinal ? finals[t] || "–" : totals[t]}
        </span>
        <span className={`block text-xs ${selected || won ? "text-primary" : "text-muted"}`}>
          {showPad ? hint : won ? "Ganador" : "\u00a0"}
        </span>
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Anotar mesa ${game.table_number}`}
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-background"
    >
      <div className="mx-auto flex max-w-md flex-col px-4 pb-10 pt-1">
        <button type="button" onClick={onClose} className="-ml-2 min-h-11 self-start px-2 text-sm text-muted hover:text-foreground">
          ‹ Juegos
        </button>
        <h2 className="text-xl font-bold">
          Mesa {game.table_number} · Ronda {roundNumber}
        </h2>
        <div className="flex flex-wrap items-center gap-x-1 text-sm text-muted">
          <span>{isDone ? "Juego completado" : `Mano ${hands.length + 1}`} ·</span>
          {game.salidor_player_id ? (
            <span>
              Sale <span className="font-semibold text-accent">{playerName(game.salidor_player_id)}</span>
            </span>
          ) : (
            <span>Sin salidor</span>
          )}
          {!isDone && mode.kind !== "salidor" && (
            <button
              type="button"
              onClick={() => go({ kind: "salidor" })}
              className="min-h-11 px-2 underline underline-offset-4 hover:text-foreground"
            >
              {game.salidor_player_id ? "Cambiar" : "Elegir"}
            </button>
          )}
        </div>

        <div className={`flex gap-3 ${isDone ? "mt-3" : "mt-1"}`}>
          {tile(0)}
          {tile(1)}
        </div>

        {error && <p role="alert" className="mt-3 text-center text-sm text-danger">{error}</p>}

        {/* ── Salidor ─────────────────────────────────────────────── */}
        {mode.kind === "salidor" && (
          <div className="mt-4 space-y-2">
            <p className="text-sm text-muted">¿Quién sale?</p>
            <div className="grid grid-cols-2 gap-2">
              {[teams[0][0], teams[1][0], teams[0][1], teams[1][1]].map((pid) => (
                <button
                  key={pid}
                  type="button"
                  disabled={saving}
                  onClick={() => run(() => setSalidor(game.id, pid))}
                  className={`min-h-12 rounded-xl border px-2 text-sm font-medium disabled:opacity-40 ${
                    game.salidor_player_id === pid ? "border-accent bg-accent/10 text-accent" : "border-border bg-surface hover:bg-surface-hover"
                  }`}
                >
                  {playerName(pid)}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => run(() => redrawSalidor(game.id))}
              className="min-h-12 w-full rounded-xl border border-accent/50 text-sm font-semibold text-accent hover:bg-accent/10 disabled:opacity-40"
            >
              Elegir al azar
            </button>
            <button type="button" onClick={() => go({ kind: "hand" })} className={`${link} w-full`}>
              Volver a anotar
            </button>
          </div>
        )}

        {/* ── Number pad ──────────────────────────────────────────── */}
        {showPad && (
          <>
            <p aria-live="polite" className="mt-2 flex h-10 items-center justify-center text-2xl font-bold tabular-nums">
              {isFinal ? (
                <span className="text-sm font-normal text-muted">
                  {team === null ? "Toca un equipo" : `Puntos finales de ${teamName(team)}`}
                </span>
              ) : points !== "" ? (
                `+ ${points}`
              ) : (
                <span className="text-sm font-normal text-muted">
                  {team === null ? "Toca el equipo que ganó la mano" : "Pon los puntos de la mano"}
                </span>
              )}
            </p>
            {mode.kind === "edit" && (
              <p className="mb-1 text-center text-sm text-accent">Corrigiendo la mano {mode.hand.hand_number}</p>
            )}
            <div className="grid grid-cols-3 gap-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].map((k) =>
                k === "" ? (
                  <span key="empty" />
                ) : (
                  <button
                    key={k}
                    type="button"
                    onMouseDown={keepFocus}
                    {...onTap(() => type(k))}
                    aria-label={k === "del" ? "Borrar" : k}
                    className="h-13 [@media(max-height:620px)]:h-11 touch-manipulation select-none rounded-xl bg-surface-hover text-2xl font-semibold active:bg-border active:opacity-70"
                  >
                    {k === "del" ? "⌫" : k}
                  </button>
                ),
              )}
            </div>
            <button
              type="button"
              onClick={save}
              disabled={!canSave}
              className="mt-3 min-h-13 touch-manipulation select-none rounded-xl bg-primary text-base font-bold text-background hover:bg-primary-hover disabled:opacity-40"
            >
              {saving ? "Guardando..." : isFinal ? "Guardar resultado final" : mode.kind === "edit" ? "Guardar corrección" : "Guardar mano"}
            </button>
          </>
        )}

        {isDone && mode.kind === "hand" && (
          <button
            type="button"
            onClick={onClose}
            className="mt-5 min-h-13 rounded-xl bg-primary text-base font-bold text-background hover:bg-primary-hover"
          >
            Volver a los juegos
          </button>
        )}

        {/* ── Secondary actions ───────────────────────────────────── */}
        <div className="mt-1 flex flex-wrap justify-center">
          {(mode.kind === "edit" || isFinal) && (
            <button type="button" onClick={() => go({ kind: "hand" })} className={link}>
              Cancelar
            </button>
          )}
          {mode.kind === "hand" && hands.length > 0 && (
            <button type="button" disabled={saving} onClick={() => run(() => removeLastHand(game.id))} className={link}>
              Deshacer última mano
            </button>
          )}
          {mode.kind === "hand" && isDone && hands.length === 0 && (
            <button type="button" disabled={saving} onClick={() => run(() => resetGameScore(game.id))} className={link}>
              Revertir resultado
            </button>
          )}
          {mode.kind === "hand" && !isDone && (
            <button type="button" onClick={() => go({ kind: "final" })} className={link}>
              Poner resultado final
            </button>
          )}
        </div>

        {/* ── Hands so far ────────────────────────────────────────── */}
        {hands.length > 0 && mode.kind !== "salidor" && (
          <div className="mt-3 overflow-hidden rounded-xl border border-border bg-surface">
            <p className="border-b border-border px-4 py-2 text-xs text-muted">Manos anotadas. Toca una para corregirla.</p>
            {[...hands].reverse().map((h) => (
              <button
                key={h.id}
                type="button"
                disabled={saving}
                onClick={() => go({ kind: "edit", hand: h })}
                className={`grid min-h-11 w-full grid-cols-3 items-center px-4 font-mono text-sm hover:bg-surface-hover ${
                  mode.kind === "edit" && mode.hand.id === h.id ? "bg-accent/10" : ""
                }`}
              >
                <span className={h.team1_points > 0 ? "font-semibold" : "text-muted"}>+{h.team1_points}</span>
                <span className="text-center text-xs text-muted">Mano {h.hand_number}</span>
                <span className={`text-right ${h.team2_points > 0 ? "font-semibold" : "text-muted"}`}>+{h.team2_points}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
