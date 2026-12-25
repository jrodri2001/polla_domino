import { redirect } from "next/navigation";

/** Kept for old links: a tournament now has a single screen for everybody. */
export default async function OldTournamentAdminPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/leaderboard/${(await params).id}`);
}
