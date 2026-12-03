// R13.1, R13.2 chart data for /health: success rate, median time to localize and
// median horizontal error per test point. Built from the same results GET /api/health
// returns, so a chart can never disagree with the health cards above it.
//
// Pure functions: no DB, no React. components/health/HealthCharts.tsx draws the rows.
//
// Author: Sumit, Nov 30 2026

import { HEALTH_RULES, type HealthStatus } from "./health";
import type { HealthPointView } from "./healthSummary";

/** Which measure a chart shows. */
export type ChartMetric = "success_rate" | "median_latency_s" | "median_error_m";

/** One bar: one test point on one device (or a test point with no attempts yet). */
export type ChartRow = {
  key: string;
  test_point_id: string;
  label: string;
  device_id: string | null;
  series: number; // index into deviceOrder(), so a device keeps its color on every chart; -1 when no device
  value: number | null; // null means there is nothing to draw
  samples: number; // how many attempts or verified samples are behind the value
  enough: boolean; // samples meet the health rule minimum, so the value is rated
  health_status: HealthStatus;
};

/** A dashed reference line taken from the health rules (Data Definitions 1.14). */
export type ChartThreshold = { value: number; label: string };

/** Lines drawn on each chart. Same numbers as HEALTH_RULES, so the chart and the colors agree. */
export const CHART_THRESHOLDS: Record<ChartMetric, ChartThreshold[]> = {
  success_rate: [
    { value: HEALTH_RULES.redSuccessBelow, label: `red below ${HEALTH_RULES.redSuccessBelow * 100}%` },
    { value: HEALTH_RULES.greenSuccessAtLeast, label: `green ${HEALTH_RULES.greenSuccessAtLeast * 100}%+` },
  ],
  median_latency_s: [],
  median_error_m: [
    { value: HEALTH_RULES.greenErrorAtMostM, label: `green ≤ ${HEALTH_RULES.greenErrorAtMostM} m` },
    { value: HEALTH_RULES.redErrorAboveM, label: `red > ${HEALTH_RULES.redErrorAboveM} m` },
  ],
};

/**
 * Lists every device in first-seen order across all test points.
 * @param points test points with their health results
 * @returns device IDs; the index is the device's color slot on every chart
 */
export function deviceOrder(points: HealthPointView[]): string[] {
  const devices: string[] = [];
  for (const point of points) {
    for (const result of point.results) {
      if (!devices.includes(result.device_id)) devices.push(result.device_id);
    }
  }
  return devices;
}

/**
 * Builds one bar per test point and device for a chart.
 * @param points test points with their health results, in display order
 * @param metric which measure to chart
 * @returns rows in the same order as the points; a point with no attempts gets one empty row
 */
export function buildChartRows(points: HealthPointView[], metric: ChartMetric): ChartRow[] {
  const devices = deviceOrder(points);
  const rows: ChartRow[] = [];
  for (const point of points) {
    if (point.results.length === 0) {
      rows.push({
        key: point.test_point_id, test_point_id: point.test_point_id, label: point.label, device_id: null,
        series: -1, value: null, samples: 0, enough: false, health_status: "gray",
      });
      continue;
    }
    for (const result of point.results) {
      const enoughAttempts = result.attempt_count >= HEALTH_RULES.minAttempts;
      const measure = {
        success_rate: { value: result.success_rate, samples: result.attempt_count, enough: enoughAttempts },
        median_latency_s: {
          value: result.median_latency_ms === null ? null : result.median_latency_ms / 1000,
          samples: result.success_count,
          enough: enoughAttempts,
        },
        median_error_m: {
          value: result.median_horizontal_error_m,
          samples: result.valid_error_count,
          enough: result.valid_error_count >= HEALTH_RULES.minValidErrors,
        },
      }[metric];
      rows.push({
        key: `${point.test_point_id}|${result.device_id}`,
        test_point_id: point.test_point_id,
        label: point.label,
        device_id: result.device_id,
        series: devices.indexOf(result.device_id),
        ...measure,
        health_status: result.health_status,
      });
    }
  }
  return rows;
}

/**
 * Picks the right end of the value axis.
 * @param rows the chart's rows
 * @param metric which measure the rows show
 * @returns 1 for success rate; for error, at least 2 m (so the 1.5 m line shows), rounded up to 0.5 m;
 *   for time, at least 10 s, rounded up to 5 s
 */
export function axisMax(rows: ChartRow[], metric: ChartMetric): number {
  if (metric === "success_rate") return 1;
  const largest = Math.max(0, ...rows.map((row) => row.value ?? 0));
  if (metric === "median_error_m") return Math.max(2, Math.ceil(largest * 2) / 2);
  return Math.max(10, Math.ceil(largest / 5) * 5);
}

/**
 * Tick values for the value axis.
 * @param max right end of the axis from axisMax()
 * @param metric which measure the axis shows
 * @returns 5 to 9 evenly spaced ticks from 0 to max
 */
export function axisTicks(max: number, metric: ChartMetric): number[] {
  const step = metric === "success_rate" ? 0.25
    : metric === "median_error_m" ? (max <= 4 ? 0.5 : 1)
      : (max <= 20 ? 5 : 10);
  const ticks: number[] = [];
  for (let tick = 0; tick <= max + 1e-9; tick += step) ticks.push(Math.round(tick * 100) / 100);
  return ticks;
}

/**
 * Formats a value the way the chart prints it.
 * @param metric which measure the value is
 * @param value the value, or null
 * @returns "73%", "4.2 s", "0.85 m", or "No data"
 */
export function formatChartValue(metric: ChartMetric, value: number | null): string {
  if (value === null) return "No data";
  if (metric === "success_rate") return `${Math.round(value * 100)}%`;
  if (metric === "median_latency_s") return `${value.toFixed(1)} s`;
  return `${value.toFixed(2)} m`;
}

/**
 * Formats an axis tick, with no extra decimals.
 * @param metric which measure the axis shows
 * @param tick a value from axisTicks()
 * @returns "25%", "5 s", "0.5 m", "1 m"
 */
export function formatTick(metric: ChartMetric, tick: number): string {
  if (metric === "success_rate") return `${Math.round(tick * 100)}%`;
  return `${tick} ${metric === "median_latency_s" ? "s" : "m"}`;
}
