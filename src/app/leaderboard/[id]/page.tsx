import { redirect } from "next/navigation";
import TournamentScreen from "@/components/tournament/TournamentScreen";
import { getTournamentData } from "@/lib/actions";

export default async function TournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const data = await getTournamentData((await params).id);
  // Also where an admin lands right after cancelling the tournament.
  if (!data) redirect("/");
  return <TournamentScreen key={data.tournament.id} initial={data} />;
}
