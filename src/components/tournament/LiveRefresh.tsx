"use client";

import { useRouter } from "next/navigation";
import { useLiveUpdates } from "./useLiveUpdates";

/** Reloads a server-rendered page when the tournament changes. */
export default function LiveRefresh({ tournamentId }: { tournamentId: string }) {
  const router = useRouter();
  useLiveUpdates(tournamentId, () => router.refresh());
  return null;
}
