"use client";

// R13.1 success-rate chart and R13.2 horizontal-error chart per test point, plus median
// time to localize (how fast). Plain HTML bars, no chart package.
// Data comes from lib/spatial/healthCharts.ts. Author: Sumit, Nov 30 2026

import type { CSSProperties } from "react";
import {
  axisMax, axisTicks, buildChartRows, CHART_THRESHOLDS, deviceOrder, formatChartValue, formatTick,
  type ChartMetric, type ChartRow,
} from "@/lib/spatial/healthCharts";
import { HEALTH_RULES } from "@/lib/spatial/health";
import type { HealthPointView } from "@/lib/spatial/healthSummary";

// Device colors in fixed order (checked for color-blind separation), light and dark steps.
// A third device and beyond reuses gray; each row also prints the device name, so color is never the only cue.
const SERIES_VARS =
  "[--series-0:#257de0] dark:[--series-0:#338ced] [--series-1:#f47230] dark:[--series-1:#e76624] [--series-x:#71717a]";
const seriesColor = (series: number) => (series === 0 || series === 1 ? `var(--series-${series})` : "var(--series-x)");

/** Solid fill when the value is rated; hatched when there are too few samples for a rating. */
function barStyle(row: ChartRow, max: number): CSSProperties {
  const color = seriesColor(row.series);
  const width = `${Math.min(100, ((row.value ?? 0) / max) * 100)}%`;
  return row.enough
    ? { width, background: color }
    : {
      width,
      border: `1px solid ${color}`,
      backgroundImage: `repeating-linear-gradient(45deg, ${color} 0 2px, transparent 2px 6px)`,
    };
}

// Column widths live in CSS variables so the gridline layer lines up with the bars at every screen size.
const WIDTHS = "[--label:5.5rem] sm:[--label:8rem] [--value:3.5rem] sm:[--value:4.5rem]";
const COLUMNS = "grid grid-cols-[var(--label)_1fr_var(--value)] items-center gap-3";

type ChartSpec = { metric: ChartMetric; title: string; note: string; samplesWord: string };
const CHARTS: ChartSpec[] = [
  {
    metric: "success_rate", title: "How often VPS found the phone (success rate)",
    note: "Share of finished tries at the mark that localized. Higher is better.", samplesWord: "attempts",
  },
  {
    metric: "median_latency_s", title: "How long it took (median time to localize)",
    note: "Seconds from the start of a try to the first position, successful tries only. Lower is better.", samplesWord: "successes",
  },
  {
    metric: "median_error_m", title: "How far off it was at the mark (median error)",
    note: "Distance between where VPS put the phone and the tape mark, verified tries only. Lower is better.",
    samplesWord: "verified samples",
  },
];

function BarChart({ spec, points, showDevice }: { spec: ChartSpec; points: HealthPointView[]; showDevice: boolean }) {
  const rows = buildChartRows(points, spec.metric);
  const max = axisMax(rows, spec.metric);
  const ticks = axisTicks(max, spec.metric);
  const lines = CHART_THRESHOLDS[spec.metric];
  const at = (value: number) => `${(value / max) * 100}%`;

  return (
    <figure className={`space-y-2 ${WIDTHS}`}>
      <figcaption>
        <h3 className="text-sm font-semibold">{spec.title}</h3>
        <p className="text-xs text-zinc-500">
          {spec.note}{lines.length > 0 && ` Dashed lines: ${lines.map((line) => line.label).join(", ")}.`}
        </p>
      </figcaption>

      {/* Threshold labels, above the plot so they never cover a bar */}
      <div className={`${COLUMNS} h-4`} aria-hidden>
        <span />
        <div className="relative h-full text-[11px] text-zinc-500">
          {lines.map((line) => (
            <span key={line.value} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: at(line.value) }}>
              {formatTick(spec.metric, line.value)}
            </span>
          ))}
        </div>
        <span />
      </div>

      <div className="relative">
        {/* Gridlines and threshold lines across the whole plot */}
        <div className="pointer-events-none absolute inset-y-0 left-[calc(var(--label)+0.75rem)] right-[calc(var(--value)+0.75rem)]" aria-hidden>
          {ticks.map((tick) => (
            <div key={tick} className="absolute inset-y-0 border-l border-zinc-100 dark:border-zinc-800" style={{ left: at(tick) }} />
          ))}
          {lines.map((line) => (
            <div key={line.value} className="absolute inset-y-0 border-l border-dashed border-zinc-400 dark:border-zinc-500"
              style={{ left: at(line.value) }} />
          ))}
        </div>

        <ul className="relative space-y-2">
          {rows.map((row) => {
            const value = formatChartValue(spec.metric, row.value);
            const rating = row.enough ? row.health_status : "not rated yet";
            const summary = `${row.label}${row.device_id ? `, ${row.device_id}` : ""}: ${value}, `
              + `${row.samples} ${spec.samplesWord}, ${rating}`;
            return (
              <li key={row.key} tabIndex={0} aria-label={summary}
                className={`${COLUMNS} group relative rounded outline-none focus-visible:ring-2 focus-visible:ring-zinc-400`}>
                <div className="min-w-0 text-sm">
                  <p className="truncate font-medium" title={row.label}>{row.label}</p>
                  {showDevice && row.device_id && <p className="truncate text-xs text-zinc-500" title={row.device_id}>{row.device_id}</p>}
                </div>
                <div className="h-5">
                  {row.value !== null && row.value > 0 && <div className="h-full rounded-r-[4px]" style={barStyle(row, max)} />}
                </div>
                <p className="text-right text-sm tabular-nums text-zinc-700 dark:text-zinc-300">{value}</p>

                {/* Hover / focus tooltip */}
                <div role="tooltip"
                  className="pointer-events-none absolute bottom-full left-[calc(var(--label)+0.75rem)] z-10 mb-1 hidden w-max max-w-xs rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs shadow-md group-hover:block group-focus:block dark:border-[#2a3d5a] dark:bg-[#0b1220]">
                  <p className="font-semibold">{row.label}{row.device_id && <span className="font-normal text-zinc-500"> · {row.device_id}</span>}</p>
                  <p>{spec.title}: <span className="font-medium tabular-nums">{value}</span></p>
                  <p className="text-zinc-500">
                    {row.samples} {spec.samplesWord} · {row.enough ? `health ${row.health_status}` : "too few for a rating"}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Value axis */}
      <div className={`${COLUMNS} h-4`} aria-hidden>
        <span />
        <div className="relative h-full text-[11px] tabular-nums text-zinc-500">
          {ticks.map((tick, i) => (
            // Phones show every other tick so the labels never run together
            <span key={tick} style={{ left: at(tick) }}
              className={`absolute -translate-x-1/2 whitespace-nowrap ${i % 2 === 1 && i !== ticks.length - 1 ? "hidden sm:inline" : ""}`}>
              {formatTick(spec.metric, tick)}
            </span>
          ))}
        </div>
        <span />
      </div>
    </figure>
  );
}

/** The three health charts for one map. Expects the same points the health cards use. */
export default function HealthCharts({ points }: { points: HealthPointView[] }) {
  const devices = deviceOrder(points);
  const anyUnrated = points.some((point) => point.results.length === 0
    || point.results.some((r) => r.attempt_count < HEALTH_RULES.minAttempts || r.valid_error_count < HEALTH_RULES.minValidErrors));

  return (
    <section className={`space-y-6 rounded-lg border border-zinc-200 bg-white p-4 dark:border-[#1b2a40] dark:bg-[#0f1a2e] ${SERIES_VARS}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="font-semibold">Charts per test point</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
          {devices.length > 1 && devices.map((device, i) => (
            <li key={device} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: seriesColor(i) }} aria-hidden />{device}
            </li>
          ))}
          {anyUnrated && (
            <li className="flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm border border-zinc-500"
                style={{ backgroundImage: "repeating-linear-gradient(45deg, #71717a 0 2px, transparent 2px 6px)" }} aria-hidden />
              Hatched: too few samples for a rating ({HEALTH_RULES.minAttempts} attempts, {HEALTH_RULES.minValidErrors} verified for error)
            </li>
          )}
          <li className="flex items-center gap-1.5">
            <span className="h-3 border-l border-dashed border-zinc-500" aria-hidden />Dashed: health rule limits (Data Definitions 1.14)
          </li>
        </ul>
      </div>
      {CHARTS.map((spec) => <BarChart key={spec.metric} spec={spec} points={points} showDevice={devices.length > 1} />)}
    </section>
  );
}
