import Link from "next/link";
import { HEALTH_HEX, pilotTotals, SEIC210_POINTS, splitLabel, type HealthColor, type PilotPoint } from "@/lib/spatial/homePilot";

const STATUS_TEXT: Record<HealthColor, string> = {
  green: "Trusted", yellow: "Watch", red: "Not trusted", gray: "Not enough tries",
};

const meters = (m: number | null) => (m === null ? "n/a" : m.toFixed(2) + " m");
const seconds = (ms: number | null) => (ms === null ? "n/a" : (ms / 1000).toFixed(1) + " s");

/** Live pilot numbers, one card per corner test point (4 across on wide screens). */
export default function PilotResults({ points, loaded, error }: { points: PilotPoint[]; loaded: boolean; error: string | null }) {
  const cards: PilotPoint[] = points.length > 0 ? points : SEIC210_POINTS.map((p) => ({
    test_point_id: p.test_point_id, ...splitLabel(p.label), status: "gray", attempts: 0, successes: 0,
    median_error_m: null, median_latency_ms: null, reason: loaded ? "No data" : "Loading",
  }));
  const totals = pilotTotals(points);

  return (
    <section aria-labelledby="results-title" className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="results-title" className="text-3xl font-bold tracking-tight text-[#101828] dark:text-[#e6edf6]">Pilot results, live</h2>
          <p className="mt-2 text-[#44546a] dark:text-[#9fb0c6]" aria-live="polite">
            {points.length === 0
              ? (loaded ? "Results could not be loaded right now." : "Loading the latest tries…")
              : `${totals.attempts} tries so far, ${totals.successes} localized, ${totals.rated} of ${points.length} test points rated.`}
            {error && points.length > 0 && " (could not refresh, showing the last numbers)"}
          </p>
        </div>
        <Link href="/health" className="font-semibold text-[#1f5bff] underline-offset-4 hover:underline dark:text-[#a9c4ff]">
          Open localization health
        </Link>
      </div>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((p) => (
          <li key={p.test_point_id} className="rounded-xl border border-[#d5dee8] bg-white p-5 shadow-sm dark:border-[#1b2a40] dark:bg-[#0f1a2e]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-2xl font-bold text-[#101828] dark:text-[#e6edf6]">{p.short}</p>
                <p className="text-sm text-[#44546a] dark:text-[#9fb0c6]">{p.name}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d5dee8] px-2.5 py-1 text-xs font-semibold text-[#101828] dark:border-[#2a3d5a] dark:text-[#e6edf6]">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: HEALTH_HEX[p.status] }} />
                {STATUS_TEXT[p.status]}
              </span>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt className="text-[#44546a] dark:text-[#9fb0c6]">Tries</dt>
              <dd className="text-right font-semibold text-[#101828] dark:text-[#e6edf6]">{p.attempts}</dd>
              <dt className="text-[#44546a] dark:text-[#9fb0c6]">Localized</dt>
              <dd className="text-right font-semibold text-[#101828] dark:text-[#e6edf6]">{p.successes}</dd>
              <dt className="text-[#44546a] dark:text-[#9fb0c6]">Median error</dt>
              <dd className="text-right font-semibold text-[#101828] dark:text-[#e6edf6]">{meters(p.median_error_m)}</dd>
              <dt className="text-[#44546a] dark:text-[#9fb0c6]">Time to localize</dt>
              <dd className="text-right font-semibold text-[#101828] dark:text-[#e6edf6]">{seconds(p.median_latency_ms)}</dd>
            </dl>
            {p.reason && <p className="mt-3 text-xs text-[#5b6b80] dark:text-[#8a9bb2]">{p.reason}</p>}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-[#44546a] dark:text-[#9fb0c6]">
        A test point gets a color after at least 10 tries and 5 measured errors.
      </p>
    </section>
  );
}
