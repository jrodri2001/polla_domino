import Link from "next/link";
import { computeStandings, findNextGame } from "@/lib/tournament";
import LiveRefresh from "./LiveRefresh";
import type { TournamentData } from "./TournamentScreen";

/** What a player wants to know on opening the app: when they play, with whom, and how they are doing. */
export default function NextGameCard({ data, playerId }: { data: TournamentData; playerId: string }) {
  const { tournament, players, rounds, games, byes, canScore } = data;
  const name = (pid: string) => players[pid]?.name ?? "?";
  const { game, round, restingIn } = findNextGame(rounds, games, byes, playerId);
  const standings = computeStandings(Object.values(players), games);
  const position = standings.findIndex((s) => s.player.id === playerId);
  const me = standings[position];
  const started = games.some((g) => g.status === "completed");
  const href = `/leaderboard/${tournament.id}`;

  const team1 = game ? [game.team1_player1, game.team1_player2] : [];
  const team2 = game ? [game.team2_player1, game.team2_player2] : [];
  const [mine, rivals] = team1.includes(playerId) ? [team1, team2] : [team2, team1];
  const partner = mine.find((pid) => pid !== playerId);
  const playing = game?.status === "in_progress";

  // The first three, plus this player when they are further down.
  const short = standings.map((s, i) => ({ s, place: i + 1 })).filter(({ s, place }) => place <= 3 || s.player.id === playerId);

  return (
    <section className="space-y-3">
      <LiveRefresh tournamentId={tournament.id} />
      <h2 className="text-sm text-muted">{tournament.name}</h2>

      <div className="rounded-2xl border border-primary/50 bg-primary/10 p-4">
        {restingIn && (
          <p className={game ? "mb-3 text-sm" : "font-semibold"}>Descansas en la ronda {restingIn.round_number}.</p>
        )}
        {game && round ? (
          <>
            <p className="text-sm font-semibold text-primary">{playing ? "Estás jugando" : "Tu próximo juego"}</p>
            <p className="mt-1 text-2xl font-bold">
              Mesa {game.table_number} · Ronda {round.round_number}
            </p>
            <p className="mt-2">
              Juegas con <strong>{partner ? name(partner) : "?"}</strong>
            </p>
            <p>
              Contra <strong>{rivals.map(name).join(" y ")}</strong>
            </p>
            {game.salidor_player_id && (
              <p className="mt-2 text-accent">
                {game.salidor_player_id === playerId ? "Sales tú" : `Sale ${name(game.salidor_player_id)}`}
              </p>
            )}
            {canScore && (
              <Link
                href={`${href}?juego=${game.id}`}
                className="mt-4 flex min-h-12 items-center justify-center rounded-xl bg-primary font-semibold text-background hover:bg-primary-hover"
              >
                Anotar
              </Link>
            )}
          </>
        ) : (
          !restingIn && (
            <p className="font-semibold">{games.length > 0 ? "Ya jugaste todos tus juegos." : "Todavía no hay juegos."}</p>
          )
        )}
      </div>

      {started && me ? (
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="font-semibold">
            Vas de {position + 1}.º de {standings.length}
          </p>
          <p className="text-sm text-muted">
            {me.wins} ganado{me.wins !== 1 ? "s" : ""} · {me.losses} perdido{me.losses !== 1 ? "s" : ""} ·{" "}
            {me.diff > 0 ? `+${me.diff}` : me.diff}
          </p>
          <ol className="mt-3 divide-y divide-border border-t border-border text-sm">
            {short.map(({ s, place }) => (
              <li key={s.player.id} className={`flex items-center gap-3 py-2 ${s.player.id === playerId ? "font-semibold text-accent" : ""}`}>
                <span className="w-6 text-right tabular-nums">{place}</span>
                <span className="min-w-0 flex-1 break-words">{s.player.name}</span>
                <span className="tabular-nums">{s.wins} G</span>
                <span className="w-12 text-right tabular-nums text-muted">{s.diff > 0 ? `+${s.diff}` : s.diff}</span>
              </li>
            ))}
          </ol>
          <Link href={`${href}?tab=tabla`} className="mt-1 flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
            Ver tabla completa
          </Link>
        </div>
      ) : (
        <Link href={href} className="flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
          Ver todos los juegos
        </Link>
      )}
    </section>
  );
}
