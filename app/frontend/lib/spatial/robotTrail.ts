// M5 pilot readout for the simulated robot phone on /live (R11.1, R12.3, R5.6):
// the trail of saved samples during a run, how far the robot is from its planned route,
// how long a sample takes from the phone to the server, and the error at the test point
// the operator sent it to (measured by the server against the tape mark).

import { distance, type Xz } from "./liveRoute";

/** One saved robot pose that has a position, from pose_samples. */
export type TrailSample = Xz & { sample_id: string; captured_at: string; received_at: string };

/** A pose_samples row as /live reads it. */
export type TrailPoseRow = {
  sample_id: string;
  world_position: { x_m: number; z_m: number } | null;
  captured_at: string;
  received_at: string;
};

/** A finished attempt by the robot phone, from localization_attempts. */
export type ArrivalAttempt = {
  attempt_id: string;
  test_point_id: string;
  outcome: string;
  started_at: string;
  latency_ms: number | null;
  horizontal_error_m: number | null;
  error_is_valid: boolean;
  test_point: { label: string } | null;
};

export type Tone = "good" | "warn" | "bad" | "none";

/** Fuchsia: no path, route or phone on the map uses it, and it shows on the splat. */
export const TRAIL_COLOR = "#e879f9";

/** Farther than this from the planned route counts as off route (same 1 m as arrival). */
export const OFF_ROUTE_M = 1.0;

/** Error limits from the health rules: green at most 1 m, red above 1.5 m. */
export const GOOD_ERROR_M = 1.0;
export const BAD_ERROR_M = 1.5;

/** Rows with a position, oldest first, one per sample_id. */
export function toTrail(rows: readonly TrailPoseRow[]): TrailSample[] {
  const seen = new Set<string>();
  const trail: TrailSample[] = [];
  for (const row of rows) {
    const p = row.world_position;
    if (!p || !Number.isFinite(p.x_m) || !Number.isFinite(p.z_m) || seen.has(row.sample_id)) continue;
    seen.add(row.sample_id);
    trail.push({ sample_id: row.sample_id, x_m: p.x_m, z_m: p.z_m, captured_at: row.captured_at, received_at: row.received_at });
  }
  return trail.sort((a, b) => Date.parse(a.captured_at) - Date.parse(b.captured_at));
}

/** Shortest horizontal distance from a point to a polyline, or null when the line is empty. */
export function distanceToPolyline(point: Xz, line: readonly Xz[]): number | null {
  if (line.length === 0) return null;
  if (line.length === 1) return distance(point, line[0]);
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    const dx = b.x_m - a.x_m;
    const dz = b.z_m - a.z_m;
    const lengthSq = dx * dx + dz * dz;
    // how far along a to b the closest point is, kept between the two ends
    const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((point.x_m - a.x_m) * dx + (point.z_m - a.z_m) * dz) / lengthSq));
    best = Math.min(best, distance(point, { x_m: a.x_m + t * dx, z_m: a.z_m + t * dz }));
  }
  return best;
}

/** Off route readout for the robot's newest position. Null when there is no planned route or position. */
export function offRoute(position: Xz | null, plannedRoute: readonly Xz[]): { distance_m: number; isOff: boolean } | null {
  if (position === null) return null;
  const d = distanceToPolyline(position, plannedRoute);
  if (d === null) return null;
  return { distance_m: d, isOff: d > OFF_ROUTE_M };
}

/**
 * Seconds from the phone taking a pose to the server saving it, or null for bad times.
 * Both clocks are network synced; a small negative from clock drift shows as 0.
 */
export function delaySeconds(sample: Pick<TrailSample, "captured_at" | "received_at">): number | null {
  const captured = Date.parse(sample.captured_at);
  const received = Date.parse(sample.received_at);
  if (!Number.isFinite(captured) || !Number.isFinite(received)) return null;
  return Math.max(0, (received - captured) / 1000);
}

/** Median delay over the trail, or null when it is empty. */
export function medianDelaySeconds(trail: readonly TrailSample[]): number | null {
  const delays = trail.map(delaySeconds).filter((d): d is number => d !== null).sort((a, b) => a - b);
  if (delays.length === 0) return null;
  const mid = Math.floor(delays.length / 2);
  return delays.length % 2 === 1 ? delays[mid] : (delays[mid - 1] + delays[mid]) / 2;
}

/** Meters walked along the trail. */
export function walkedMeters(trail: readonly Xz[]): number {
  let total = 0;
  for (let i = 1; i < trail.length; i++) total += distance(trail[i - 1], trail[i]);
  return total;
}

/** Delay color: under 2 s is fine for a live map, over 5 s is stale. */
export function delayTone(seconds: number | null): Tone {
  if (seconds === null) return "none";
  if (seconds <= 2) return "good";
  return seconds <= 5 ? "warn" : "bad";
}

/** One line for the newest finished attempt: the arrival error at the tape mark. */
export function describeArrival(attempt: ArrivalAttempt | null): { text: string; tone: Tone } {
  if (attempt === null) return { text: "no attempt yet", tone: "none" };
  const label = attempt.test_point?.label ?? "test point";
  if (attempt.outcome === "success") {
    const time = attempt.latency_ms !== null ? " in " + (attempt.latency_ms / 1000).toFixed(1) + " s" : "";
    if (attempt.error_is_valid && attempt.horizontal_error_m !== null) {
      const error = attempt.horizontal_error_m;
      const tone: Tone = error <= GOOD_ERROR_M ? "good" : error <= BAD_ERROR_M ? "warn" : "bad";
      return { text: label + ": " + error.toFixed(2) + " m from the tape mark (localized" + time + ")", tone };
    }
    return { text: label + ": localized" + time + ", error not measured", tone: "warn" };
  }
  if (attempt.outcome === "timeout") return { text: label + ": no position in 30 s (timeout)", tone: "bad" };
  if (attempt.outcome === "cancelled") return { text: label + ": try cancelled on the phone", tone: "none" };
  return { text: label + ": " + attempt.outcome.replaceAll("_", " "), tone: "bad" };
}

/** Where the trail starts: the run start if there is one, otherwise when the operator sent the target. */
export function trailStart(runStartedAt: string | null, targetIssuedAt: string | null): string | null {
  return runStartedAt ?? targetIssuedAt;
}
