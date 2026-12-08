"use client";

// Home page: the live health of every SEIC 210 test point from GET /api/health,
// read once on load and then every 30 s.

import { useEffect, useState } from "react";
import { ACTIVE_MAP } from "@/lib/spatial/activeMap";
import { pilotPointsFromHealth, type PilotPoint } from "@/lib/spatial/homePilot";

export const HOME_HEALTH_REFRESH_MS = 30000;

export function useHomeHealth(): { points: PilotPoint[]; loaded: boolean; error: string | null } {
  const [state, setState] = useState<{ points: PilotPoint[]; loaded: boolean; error: string | null }>({ points: [], loaded: false, error: null });

  useEffect(() => {
    let stopped = false;
    async function read() {
      try {
        const response = await fetch("/api/health?map_version_id=" + ACTIVE_MAP.mapVersionId, { cache: "no-store" });
        if (!response.ok) throw new Error("health " + response.status);
        const points = pilotPointsFromHealth(await response.json());
        if (!stopped) setState({ points, loaded: true, error: null });
      } catch (error) {
        if (!stopped) setState((old) => ({ ...old, loaded: true, error: (error as Error).message }));
        // keep the last numbers; the cards say they could not be refreshed
      }
    }
    void read();
    const timer = setInterval(read, HOME_HEALTH_REFRESH_MS);
    return () => { stopped = true; clearInterval(timer); };
  }, []);

  return state;
}
