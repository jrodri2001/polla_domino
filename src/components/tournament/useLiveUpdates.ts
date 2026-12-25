"use client";

import { useEffect, useRef } from "react";

/**
 * Calls `onChange` when the tournament changes, and when the phone comes back
 * to the page, because a locked phone misses the live updates.
 */
export function useLiveUpdates(tournamentId: string, onChange: () => void) {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });

  useEffect(() => {
    const run = () => latest.current();
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    const es = new EventSource(`/api/events?tournamentId=${tournamentId}`);
    es.onmessage = run;
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      es.close();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [tournamentId]);
}
