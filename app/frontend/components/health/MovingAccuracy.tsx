"use client";

// M5 pilot: is the robot's position trustworthy while it moves, not only at the marks?
// Every sample the robot phone sent in the last 24 hours while walking, measured as the distance
// to the nearest walkable path (a robot should stay on a path), plus the phone to server delay.

import { useEffect, useMemo, useState } from "react";
import { useGraph } from "@/components/live/useGraph";
import { KNOWN_DEVICES } from "@/lib/spatial/deviceTypes";
import { summarizeMoving } from "@/lib/spatial/movingAccuracy";
import { toTrail, type TrailPoseRow, type TrailSample } from "@/lib/spatial/robotTrail";
import { supabaseBrowser } from "@/lib/spatial/supabaseBrowser";

const ROBOT_IDS = KNOWN_DEVICES.filter((device) => device.deviceType === "robot").map((device) => device.deviceId);
const WINDOW_HOURS = 24;
const BUCKET_COLORS = ["bg-emerald-500", "bg-lime-400", "bg-amber-400", "bg-red-500"];
const card = "rounded-lg border border-zinc-200 bg-white p-4 dark:border-[#1b2a40] dark:bg-[#0f1a2e]";

const percent = (share: number | null) => (share === null ? "n/a" : Math.round(share * 100) + "%");
const meters = (m: number | null) => (m === null ? "n/a" : m.toFixed(2) + " m");
const secs = (s: number | null) => (s === null ? "n/a" : s.toFixed(1) + " s");
const clock = (iso: string | null) => (iso === null ? "" : new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }));

export default function MovingAccuracy({ mapVersionId }: { mapVersionId: string }) {
  const { graph } = useGraph(mapVersionId);
  const [trail, setTrail] = useState<TrailSample[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stopped = false;
    const since = new Date(Date.now() - WINDOW_HOURS * 3600 * 1000).toISOString();
    supabaseBrowser.from("pose_samples").select("sample_id,world_position,captured_at,received_at")
      .eq("map_version_id", mapVersionId).in("device_id", ROBOT_IDS).gte("captured_at", since)
      .not("world_position", "is", null).order("captured_at", { ascending: true }).limit(5000)
      .then(({ data, error: readError }) => {
        if (stopped) return;
        if (readError) setError(readError.message);
        else setTrail(toTrail((data ?? []) as unknown as TrailPoseRow[]));
      });
    return () => { stopped = true; };
  }, [mapVersionId]);

  const summary = useMemo(() => {
    if (trail === null || graph === null) return null;
    return summarizeMoving(trail, graph.segments.map((segment) => segment.geometry));
  }, [trail, graph]);

  return (
    <section className={card} aria-labelledby="moving-title">
      <h2 id="moving-title" className="font-semibold">While moving: can the robot trust its position?</h2>
      <p className="mt-1 text-sm text-zinc-600 dark:text-[#9fb0c6]">
        Every position the robot phone sent while walking in the last {WINDOW_HOURS} hours, measured as the distance to the
        nearest walkable path. A robot should stay on a path, so this is the navigation error between the marks.
      </p>

      {error && <p className="mt-3 text-sm text-red-500">Could not read the samples: {error}</p>}
      {!error && summary === null && <p className="mt-3 text-sm text-zinc-500">Loading…</p>}
      {summary !== null && summary.movingSamples === 0 && (
        <p className="mt-3 text-sm text-zinc-500">No walking samples from the robot phone in the last {WINDOW_HOURS} hours.</p>
      )}

      {summary !== null && summary.movingSamples > 0 && (
        <>
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <dt className="text-sm text-zinc-600 dark:text-[#9fb0c6]">Within 1 m of a path</dt>
              <dd className="text-2xl font-semibold">{percent(summary.withinOneMeterShare)}</dd>
            </div>
            <div>
              <dt className="text-sm text-zinc-600 dark:text-[#9fb0c6]">Median distance off the path</dt>
              <dd className="text-2xl font-semibold">{meters(summary.medianOffPathM)}</dd>
            </div>
            <div>
              <dt className="text-sm text-zinc-600 dark:text-[#9fb0c6]">Data delay, phone to server</dt>
              <dd className="text-2xl font-semibold">{secs(summary.medianDelayS)}</dd>
              <dd className="text-xs text-zinc-500">slowest 10%: {secs(summary.p90DelayS)}</dd>
            </div>
          </dl>

          <h3 className="mt-5 text-sm font-semibold">Distance off the path, share of walking samples</h3>
          <div className="mt-2 flex h-6 w-full overflow-hidden rounded" role="img"
            aria-label={summary.buckets.map((b) => `${b.label}: ${percent(b.share)}`).join(", ")}>
            {summary.buckets.map((bucket, index) => bucket.share > 0 && (
              <div key={bucket.label} className={BUCKET_COLORS[index]} style={{ width: bucket.share * 100 + "%" }} />
            ))}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {summary.buckets.map((bucket, index) => (
              <li key={bucket.label} className="inline-flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${BUCKET_COLORS[index]}`} aria-hidden />
                {bucket.label}: <span className="font-semibold">{percent(bucket.share)}</span>
                <span className="text-zinc-500">({bucket.count})</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-zinc-500">
            {summary.movingSamples} walking samples out of {summary.samples} sent, {clock(summary.from)} to {clock(summary.to)}.
            Standing still and VPS jumps (faster than 3 m/s) are left out. Good: most samples within 1 m.
          </p>
        </>
      )}
    </section>
  );
}
