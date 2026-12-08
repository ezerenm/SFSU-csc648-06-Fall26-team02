// M5 pilot: how trustworthy the robot phone's position is while it moves (/health).
// For every saved sample taken while walking: how far it is from the nearest walkable path
// (the robot should always be on a path, so this is the navigation error), and how long the
// sample took from the phone to the server.

import type { Xz } from "./liveRoute";
import { delaySeconds, distanceToPolyline, type TrailSample } from "./robotTrail";

/** Off-path buckets in meters; the last one is everything above 2 m. */
export const OFF_PATH_BUCKETS = [
  { label: "0 to 0.5 m", max: 0.5 },
  { label: "0.5 to 1 m", max: 1 },
  { label: "1 to 2 m", max: 2 },
  { label: "over 2 m", max: Infinity },
] as const;

/** A sample counts as moving between these speeds; slower is standing, faster is a VPS jump. */
export const MOVING_MIN_M_S = 0.15;
export const MOVING_MAX_M_S = 3;
/** Samples further apart than this are a new walk, not one step. */
export const MAX_STEP_S = 5;

export type MovingSummary = {
  samples: number;
  movingSamples: number;
  buckets: { label: string; count: number; share: number }[];
  medianOffPathM: number | null;
  withinOneMeterShare: number | null;
  medianDelayS: number | null;
  p90DelayS: number | null;
  from: string | null;
  to: string | null;
};

/** Distance from a point to the nearest of the paths, or null when there are no paths. */
export function offPathDistance(point: Xz, paths: readonly (readonly Xz[])[]): number | null {
  let best: number | null = null;
  for (const path of paths) {
    const d = distanceToPolyline(point, path);
    if (d !== null && (best === null || d < best)) best = d;
  }
  return best;
}

/** Samples taken while walking: speed from the previous sample between MOVING_MIN and MOVING_MAX. */
export function movingSamples(trail: readonly TrailSample[]): TrailSample[] {
  const moving: TrailSample[] = [];
  for (let i = 1; i < trail.length; i++) {
    const dt = (Date.parse(trail[i].captured_at) - Date.parse(trail[i - 1].captured_at)) / 1000;
    if (!(dt > 0) || dt > MAX_STEP_S) continue;
    const speed = Math.hypot(trail[i].x_m - trail[i - 1].x_m, trail[i].z_m - trail[i - 1].z_m) / dt;
    if (speed >= MOVING_MIN_M_S && speed <= MOVING_MAX_M_S) moving.push(trail[i]);
  }
  return moving;
}

function quantile(sorted: readonly number[], q: number): number | null {
  if (sorted.length === 0) return null;
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  const high = Math.ceil(at);
  return sorted[low] + (sorted[high] - sorted[low]) * (at - low);
}

/** The "while moving" numbers for /health from a trail (oldest first) and the map's paths. */
export function summarizeMoving(trail: readonly TrailSample[], paths: readonly (readonly Xz[])[]): MovingSummary {
  const moving = movingSamples(trail);
  const offPath = moving.map((s) => offPathDistance(s, paths)).filter((d): d is number => d !== null).sort((a, b) => a - b);
  const delays = trail.map(delaySeconds).filter((d): d is number => d !== null).sort((a, b) => a - b);
  let lower = 0;
  const buckets = OFF_PATH_BUCKETS.map((bucket) => {
    const count = offPath.filter((d) => d > lower && d <= bucket.max || (lower === 0 && d === 0)).length;
    lower = bucket.max;
    return { label: bucket.label, count, share: offPath.length ? count / offPath.length : 0 };
  });
  return {
    samples: trail.length,
    movingSamples: offPath.length,
    buckets,
    medianOffPathM: quantile(offPath, 0.5),
    withinOneMeterShare: offPath.length ? offPath.filter((d) => d <= 1).length / offPath.length : null,
    medianDelayS: quantile(delays, 0.5),
    p90DelayS: quantile(delays, 0.9),
    from: trail.length ? trail[0].captured_at : null,
    to: trail.length ? trail[trail.length - 1].captured_at : null,
  };
}
