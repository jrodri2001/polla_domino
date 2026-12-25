import type { Game } from "@/lib/types";

// ── Clickable summary of a game: table, status, salidor, teams and score ────

export default function GameHeader({
  game,
  handCount,
  playerName,
  expanded,
  onToggle,
}: {
  game: Game;
  handCount: number;
  playerName: (id: string) => string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const total1 = game.team1_score ?? 0;
  const total2 = game.team2_score ?? 0;
  const isDone = game.status === "completed";

  // Phones show one player per line; wider screens fit "A & B" on one.
  function renderTeam(p1: string, p2: string, won: boolean, align: string) {
    return (
      <span className={`min-w-0 flex-1 break-words font-medium ${align} ${isDone && won ? "text-primary" : ""}`}>
        <span className="block sm:inline">{playerName(p1)}</span>
        <span className="hidden sm:inline">{" & "}</span>
        <span className="block sm:inline">{playerName(p2)}</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onToggle}
      className="flex w-full cursor-pointer items-center gap-2 px-3 py-3 text-left hover:bg-surface-hover/50 sm:gap-3 sm:px-4"
    >
      <span className="min-w-0 flex-1">
        <span className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className="text-muted">Mesa {game.table_number}</span>
          {isDone && (
            <span className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-primary">
              Completado
            </span>
          )}
          {game.status === "in_progress" && (
            <span className="rounded-full bg-accent/15 px-2 py-0.5 font-semibold text-accent">
              En juego · {handCount} mano{handCount !== 1 ? "s" : ""}
            </span>
          )}
          {game.salidor_player_id && (
            <span className="text-muted">
              Sale: <span className="font-semibold text-accent">{playerName(game.salidor_player_id)}</span>
            </span>
          )}
        </span>
        <span className="flex items-center gap-2 text-sm sm:gap-3">
          {renderTeam(game.team1_player1, game.team1_player2, total1 > total2, "text-right")}
          <span
            className={`shrink-0 whitespace-nowrap rounded px-2.5 py-1 font-mono text-base font-semibold ${
              isDone
                ? "bg-primary/10 text-primary"
                : handCount > 0
                  ? "bg-accent/10 text-accent"
                  : "bg-surface-hover text-muted"
            }`}
          >
            {total1} - {total2}
          </span>
          {renderTeam(game.team2_player1, game.team2_player2, total2 > total1, "text-left")}
        </span>
      </span>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 20 20"
        fill="currentColor"
        className={`h-4 w-4 shrink-0 text-muted transition-transform ${expanded ? "rotate-180" : ""}`}
      >
        <path
          fillRule="evenodd"
          d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06z"
          clipRule="evenodd"
        />
      </svg>
    </button>
  );
}
