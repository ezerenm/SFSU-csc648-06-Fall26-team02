// Home page pilot view: SEIC 210 test points, the simulated robot's loop between them,
// and the live health numbers from /api/health turned into one card per test point.

import { distance, type Xz } from "./liveRoute";

export type HealthColor = "green" | "yellow" | "red" | "gray";

/** One test point as the home page shows it. */
export type PilotPoint = {
  test_point_id: string;
  /** "TP2" */
  short: string;
  /** "Back middle" */
  name: string;
  status: HealthColor;
  attempts: number;
  successes: number;
  median_error_m: number | null;
  median_latency_ms: number | null;
  reason: string | null;
};

/** Colors shared by the 3D scene and the cards; same families as /health. */
export const HEALTH_HEX: Record<HealthColor, string> = {
  green: "#10b981", yellow: "#fbbf24", red: "#ef4444", gray: "#a1a1aa",
};

export const ROBOT_HEX = "#f2662d";

/**
 * Decorative copy of the SEIC 210 v1 test points (world frame, meters), from
 * 202612020001_seic210_v1_map.sql. The live pages read the real graph from the database.
 */
export const SEIC210_POINTS: readonly (Xz & { test_point_id: string; label: string })[] = [
  { test_point_id: "c6000000-0000-4000-8000-000000000001", label: "TP1 Door", x_m: -3.4, z_m: -1.0 },
  { test_point_id: "c6000000-0000-4000-8000-000000000002", label: "TP2 Back middle", x_m: -1.45, z_m: 3.7 },
  { test_point_id: "c6000000-0000-4000-8000-000000000003", label: "TP3 Back left", x_m: 0.7, z_m: 7.1 },
  { test_point_id: "c6000000-0000-4000-8000-000000000004", label: "TP4 Front left", x_m: 5.45, z_m: 4.5 },
  { test_point_id: "c6000000-0000-4000-8000-000000000005", label: "TP5 Front right", x_m: 3.9, z_m: -2.0 },
  { test_point_id: "c6000000-0000-4000-8000-000000000006", label: "TP6 Center", x_m: 1.3, z_m: 1.9 },
];

/** Every path segment of SEIC 210 v1 as a polyline (same geometry as the migration). */
export const SEIC210_PATHS: readonly Xz[][] = [
  [{ x_m: -3.4, z_m: -1.0 }, { x_m: -1.85, z_m: 1.8 }],
  [{ x_m: -1.85, z_m: 1.8 }, { x_m: -1.45, z_m: 3.7 }],
  [{ x_m: -1.85, z_m: 1.8 }, { x_m: 1.3, z_m: 1.9 }],
  [{ x_m: -1.45, z_m: 3.7 }, { x_m: 0.7, z_m: 7.1 }],
  [{ x_m: 0.7, z_m: 7.1 }, { x_m: 2.75, z_m: 6.75 }, { x_m: 5.45, z_m: 4.5 }],
  [{ x_m: 5.45, z_m: 4.5 }, { x_m: 4.5, z_m: -1.1 }, { x_m: 3.9, z_m: -2.0 }],
  [{ x_m: 1.3, z_m: 1.9 }, { x_m: 3.25, z_m: 0.85 }, { x_m: 3.35, z_m: 0.55 }, { x_m: 3.4, z_m: -1.2 }, { x_m: 3.9, z_m: -2.0 }],
  [{ x_m: 1.3, z_m: 1.9 }, { x_m: 3.6, z_m: 1.25 }, { x_m: 5.45, z_m: 4.5 }],
  [{ x_m: -3.4, z_m: -1.0 }, { x_m: -2.25, z_m: -1.8 }, { x_m: 2.55, z_m: -2.85 }, { x_m: 3.9, z_m: -2.0 }],
];

/** The robot's pilot loop: TP1, TP2, TP3, TP4, TP5 and back to TP1. Stops are the test points. */
export const ROBOT_LOOP: readonly { stop: string | null; at: Xz }[] = [
  { stop: "TP1", at: { x_m: -3.4, z_m: -1.0 } },
  { stop: null, at: { x_m: -1.85, z_m: 1.8 } },
  { stop: "TP2", at: { x_m: -1.45, z_m: 3.7 } },
  { stop: "TP3", at: { x_m: 0.7, z_m: 7.1 } },
  { stop: null, at: { x_m: 2.75, z_m: 6.75 } },
  { stop: "TP4", at: { x_m: 5.45, z_m: 4.5 } },
  { stop: null, at: { x_m: 4.5, z_m: -1.1 } },
  { stop: "TP5", at: { x_m: 3.9, z_m: -2.0 } },
  { stop: null, at: { x_m: 2.55, z_m: -2.85 } },
  { stop: null, at: { x_m: -2.25, z_m: -1.8 } },
];

/** "TP2 Back middle" to { short: "TP2", name: "Back middle" }. */
export function splitLabel(label: string): { short: string; name: string } {
  const match = /^(TP\d+)\s*(.*)$/.exec(label.trim());
  return match ? { short: match[1], name: match[2] } : { short: label, name: "" };
}

type HealthResult = {
  attempt_count?: number; success_count?: number; median_horizontal_error_m?: number | null;
  median_latency_ms?: number | null; health_status?: string; reason?: string | null;
};

const COLORS: readonly string[] = ["green", "yellow", "red", "gray"];

/**
 * One card per real test point from a GET /api/health answer. When several phones have
 * results for a point, the one with the most attempts is shown. Anything unreadable is gray.
 */
export function pilotPointsFromHealth(body: unknown): PilotPoint[] {
  const points = (body as { points?: unknown } | null)?.points;
  if (!Array.isArray(points)) return [];
  const cards: PilotPoint[] = [];
  for (const raw of points) {
    const point = raw as { test_point_id?: unknown; label?: unknown; is_synthetic?: unknown; results?: unknown };
    if (typeof point.test_point_id !== "string" || typeof point.label !== "string" || point.is_synthetic === true) continue;
    const results = (Array.isArray(point.results) ? point.results : []) as HealthResult[];
    const best = results.reduce<HealthResult | null>((a, b) => (a === null || (b.attempt_count ?? 0) > (a.attempt_count ?? 0) ? b : a), null);
    const status = best && COLORS.includes(best.health_status ?? "") ? (best.health_status as HealthColor) : "gray";
    cards.push({
      test_point_id: point.test_point_id,
      ...splitLabel(point.label),
      status,
      attempts: best?.attempt_count ?? 0,
      successes: best?.success_count ?? 0,
      median_error_m: best?.median_horizontal_error_m ?? null,
      median_latency_ms: best?.median_latency_ms ?? null,
      reason: best === null ? "No tries yet" : best.reason ?? null,
    });
  }
  return cards.sort((a, b) => a.short.localeCompare(b.short, undefined, { numeric: true }));
}

/** Totals over all cards for the summary line. */
export function pilotTotals(points: readonly PilotPoint[]): { attempts: number; successes: number; rated: number } {
  return points.reduce((t, p) => ({
    attempts: t.attempts + p.attempts,
    successes: t.successes + p.successes,
    rated: t.rated + (p.status === "gray" ? 0 : 1),
  }), { attempts: 0, successes: 0, rated: 0 });
}

/** Walking speed and the pause at each test point, for the home animation. */
export const ROBOT_SPEED_M_S = 0.9;
export const STOP_PAUSE_S = 1.8;

/**
 * Where the simulated robot is `seconds` into its loop: it walks at ROBOT_SPEED_M_S and
 * pauses STOP_PAUSE_S at every test point. `stop` is the test point it is paused at, if any.
 */
export function robotOnLoop(seconds: number, loop: readonly { stop: string | null; at: Xz }[] = ROBOT_LOOP): { at: Xz; stop: string | null; heading: number } {
  const legs = loop.map((p, i) => ({ from: p, to: loop[(i + 1) % loop.length] }));
  const legTime = (leg: (typeof legs)[number]) => (leg.from.stop ? STOP_PAUSE_S : 0) + distance(leg.from.at, leg.to.at) / ROBOT_SPEED_M_S;
  const cycle = legs.reduce((sum, leg) => sum + legTime(leg), 0);
  let t = cycle > 0 ? ((seconds % cycle) + cycle) % cycle : 0;
  for (const leg of legs) {
    const heading = Math.atan2(leg.to.at.x_m - leg.from.at.x_m, leg.to.at.z_m - leg.from.at.z_m);
    const pause = leg.from.stop ? STOP_PAUSE_S : 0;
    if (t < pause) return { at: leg.from.at, stop: leg.from.stop, heading };
    t -= pause;
    const walk = distance(leg.from.at, leg.to.at) / ROBOT_SPEED_M_S;
    if (t < walk) {
      const f = walk === 0 ? 0 : t / walk;
      return { at: { x_m: leg.from.at.x_m + f * (leg.to.at.x_m - leg.from.at.x_m), z_m: leg.from.at.z_m + f * (leg.to.at.z_m - leg.from.at.z_m) }, stop: null, heading };
    }
    t -= walk;
  }
  return { at: loop[0].at, stop: loop[0].stop, heading: 0 };
}
