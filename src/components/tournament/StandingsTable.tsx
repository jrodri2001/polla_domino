import type { Standing } from "@/lib/tournament";

export default function StandingsTable({ standings, myPlayerId }: { standings: Standing[]; myPlayerId: string | null }) {
  const head = "px-1.5 py-3 text-center font-medium sm:px-4";
  const cell = "px-1.5 py-3 text-center sm:px-4";
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-surface text-left text-muted">
            <tr>
              <th className={head}>#</th>
              <th className="px-1.5 py-3 font-medium sm:px-4">Jugador</th>
              <th className={head}>PJ</th>
              <th className={head}>G</th>
              <th className={head}>P</th>
              <th className={`hidden sm:table-cell ${head}`}>PF</th>
              <th className={`hidden sm:table-cell ${head}`}>PC</th>
              <th className={head}>DIF</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {standings.map((s, i) => (
              <tr
                key={s.player.id}
                className={`hover:bg-surface-hover ${!s.player.active ? "opacity-50" : ""} ${s.player.id === myPlayerId ? "bg-accent/10 ring-1 ring-inset ring-accent/30" : i < 2 ? "bg-primary/5" : ""}`}
              >
                <td className={`${cell} font-bold`}>{["🥇", "🥈", "🥉"][i] ?? i + 1}</td>
                <td className="break-words px-1.5 py-3 font-medium sm:whitespace-nowrap sm:px-4">
                  {s.player.name}
                  {!s.player.active && <span className="ml-1.5 text-xs text-danger">(inactivo)</span>}
                  {s.player.id === myPlayerId && <span className="ml-1.5 text-xs text-accent">(tú)</span>}
                </td>
                <td className={cell}>{s.played}</td>
                <td className={`${cell} font-semibold text-primary`}>{s.wins}</td>
                <td className={`${cell} text-danger`}>{s.losses}</td>
                <td className={`hidden sm:table-cell ${cell}`}>{s.pf}</td>
                <td className={`hidden sm:table-cell ${cell}`}>{s.pa}</td>
                <td
                  className={`${cell} font-mono font-semibold ${s.diff > 0 ? "text-primary" : s.diff < 0 ? "text-danger" : "text-muted"}`}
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
    </div>
  );
}
