"use client";

// M5 pilot readout: reads the robot phone's saved samples and its newest finished attempt
// since the trail start (the run start, or when the operator sent the target).
// Reads the database every 2 s while a run or a target is active, then keeps the last
// answer on screen so the trail stays visible after Stop run.

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/spatial/supabaseBrowser";
import { toTrail, type ArrivalAttempt, type TrailPoseRow, type TrailSample } from "@/lib/spatial/robotTrail";

export const TRAIL_POLL_MS = 2000;
/** About 8 minutes of samples at 2 per second. */
export const TRAIL_LIMIT = 1000;

const POSE_COLUMNS = "sample_id,world_position,captured_at,received_at";
const ATTEMPT_COLUMNS = "attempt_id,test_point_id,outcome,started_at,latency_ms,horizontal_error_m,error_is_valid,test_point:test_points!inner(label)";

export type RobotTrail = { trail: TrailSample[]; arrival: ArrivalAttempt | null; error: string | null };

const EMPTY: RobotTrail = { trail: [], arrival: null, error: null };

export function useRobotTrail(mapVersionId: string, deviceId: string | null, since: string | null, active: boolean): RobotTrail {
  const [state, setState] = useState<RobotTrail & { key: string }>({ ...EMPTY, key: "" });
  const key = deviceId !== null && since !== null ? deviceId + "|" + since : "";

  useEffect(() => {
    if (!active || deviceId === null || since === null) return;
    // nothing to read; the last answer stays on screen

    let stopped = false;
    let reading = false;

    async function read() {
      if (reading) return;
      reading = true;
      const [poses, attempts] = await Promise.all([
        supabaseBrowser.from("pose_samples").select(POSE_COLUMNS)
          .eq("map_version_id", mapVersionId).eq("device_id", deviceId!)
          .gte("captured_at", since!).not("world_position", "is", null)
          .order("captured_at", { ascending: true }).limit(TRAIL_LIMIT),
        supabaseBrowser.from("localization_attempts").select(ATTEMPT_COLUMNS)
          .eq("map_version_id", mapVersionId).eq("device_id", deviceId!).eq("mode", "live")
          .neq("outcome", "in_progress").gte("started_at", since!)
          .order("received_at", { ascending: false }).limit(1),
      ]);
      reading = false;
      if (stopped) return;
      const error = poses.error?.message ?? attempts.error?.message ?? null;
      if (error !== null) {
        setState((old) => ({ ...old, error, key: key }));
        // keep the old trail and show why it stopped updating
        return;
      }
      setState({
        trail: toTrail((poses.data ?? []) as unknown as TrailPoseRow[]),
        arrival: ((attempts.data ?? [])[0] as unknown as ArrivalAttempt | undefined) ?? null,
        error: null,
        key,
      });
    }

    void read();
    const timer = setInterval(read, TRAIL_POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [mapVersionId, deviceId, since, active, key]);

  return state.key === key ? state : EMPTY;
  // a new run or target starts with an empty trail
}
