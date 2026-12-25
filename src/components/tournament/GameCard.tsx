"use client";

import { useState } from "react";
import { playersOf } from "@/lib/tournament";
import type { Game, Hand } from "@/lib/types";

/** One table of a round. Whoever may score gets a button that opens the scoring screen. */
export default function GameCard({
  game,
  hands,
  playerName,
  myPlayerId,
  onScore,
}: {
  game: Game;
  hands: Hand[];
  playerName: (id: string) => string;
  myPlayerId: string | null;
  onScore?: () => void;
}) {
  const [showHands, setShowHands] = useState(false);
  const total1 = game.team1_score ?? 0;
  const total2 = game.team2_score ?? 0;
  const isDone = game.status === "completed";
  const isMine = !!myPlayerId && playersOf(game).includes(myPlayerId);

  const team = (p1: string, p2: string, won: boolean, align: string) => (
    <span className={`min-w-0 flex-1 break-words font-medium ${align} ${isDone && won ? "text-primary" : ""}`}>
      <span className="block">{playerName(p1)}</span>
      <span className="block">{playerName(p2)}</span>
    </span>
  );

  return (
    <div className={`flex flex-col rounded-xl border bg-surface p-3.5 ${isMine && !isDone ? "border-accent/60" : "border-border"}`}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
        <span>Mesa {game.table_number}</span>
        {isDone && <span className="font-semibold text-primary">Completado</span>}
        {game.status === "in_progress" && (
          <span className="font-semibold text-accent">
            En juego · {hands.length} mano{hands.length !== 1 ? "s" : ""}
          </span>
        )}
        {game.salidor_player_id && (
          <span>
            Sale <span className="font-semibold text-accent">{playerName(game.salidor_player_id)}</span>
          </span>
        )}
      </p>
      <div className="mt-2 flex flex-1 items-center gap-2.5 text-sm">
        {team(game.team1_player1, game.team1_player2, total1 > total2, "text-right")}
        <span
          className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 font-mono text-base font-semibold ${
            isDone ? "bg-primary/10 text-primary" : hands.length > 0 ? "bg-accent/10 text-accent" : "bg-surface-hover text-muted"
          }`}
        >
          {total1} - {total2}
        </span>
        {team(game.team2_player1, game.team2_player2, total2 > total1, "text-left")}
      </div>

      {onScore ? (
        <button
          type="button"
          onClick={onScore}
          aria-label={`${isDone ? "Corregir" : "Anotar"} mesa ${game.table_number}`}
          className={
            isDone
              ? "mt-2 min-h-11 text-sm text-muted hover:text-foreground"
              : "mt-3 min-h-12 rounded-xl bg-primary text-base font-semibold text-background hover:bg-primary-hover"
          }
        >
          {isDone ? "Ver o corregir" : "Anotar"}
        </button>
      ) : (
        hands.length > 0 && (
          <>
            <button
              type="button"
              aria-expanded={showHands}
              onClick={() => setShowHands((v) => !v)}
              className="mt-2 min-h-11 text-sm text-muted hover:text-foreground"
            >
              {showHands ? "Ocultar manos" : "Ver manos"}
            </button>
            {showHands && (
              <ol className="space-y-1 font-mono text-sm text-muted">
                {hands.map((h) => (
                  <li key={h.id} className="flex justify-center gap-4">
                    <span className="w-8 text-right">M{h.hand_number}</span>
                    <span className={`w-10 text-right ${h.team1_points > 0 ? "text-foreground" : ""}`}>+{h.team1_points}</span>
                    <span className={`w-10 ${h.team2_points > 0 ? "text-foreground" : ""}`}>+{h.team2_points}</span>
                  </li>
                ))}
              </ol>
            )}
          </>
        )
      )}
    </div>
  );
}
