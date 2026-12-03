import assert from "node:assert/strict";
import { test } from "node:test";
import type { HealthResult } from "../lib/spatial/health";
import type { HealthPointView } from "../lib/spatial/healthSummary";
import {
  axisMax, axisTicks, buildChartRows, CHART_THRESHOLDS, deviceOrder, formatChartValue, formatTick,
} from "../lib/spatial/healthCharts";

function result(over: Partial<HealthResult> = {}): HealthResult {
  return {
    test_point_id: "tp1", map_version_id: "map1", device_id: "iphone-a", mode: "live", attempt_ids: [],
    attempt_count: 10, success_count: 8, success_rate: 0.8, median_latency_ms: 4200,
    valid_error_count: 6, median_horizontal_error_m: 0.85, health_status: "green", reason: "", ...over,
  };
}
const point = (id: string, results: HealthResult[]): HealthPointView =>
  ({ test_point_id: id, label: id.toUpperCase(), is_synthetic: false, results });

test("deviceOrder lists devices once, in first-seen order", () => {
  const points = [
    point("tp1", [result({ device_id: "b" }), result({ device_id: "a" })]),
    point("tp2", [result({ device_id: "a" }), result({ device_id: "c" })]),
  ];
  assert.deepEqual(deviceOrder(points), ["b", "a", "c"]);
});

test("a device keeps the same color slot on every test point", () => {
  const points = [point("tp1", [result({ device_id: "b" })]), point("tp2", [result({ device_id: "a" }), result({ device_id: "b" })])];
  const rows = buildChartRows(points, "success_rate");
  assert.deepEqual(rows.map((r) => [r.test_point_id, r.device_id, r.series]), [["tp1", "b", 0], ["tp2", "a", 1], ["tp2", "b", 0]]);
});

test("a test point with no attempts gets one empty, unrated row", () => {
  const [row] = buildChartRows([point("tp3", [])], "median_error_m");
  assert.equal(row.value, null);
  assert.equal(row.samples, 0);
  assert.equal(row.enough, false);
  assert.equal(row.health_status, "gray");
  assert.equal(row.series, -1);
});

test("success rate rows use attempts and the 10-attempt minimum", () => {
  const points = [point("tp1", [result()]), point("tp2", [result({ attempt_count: 9, success_rate: 1 })])];
  const rows = buildChartRows(points, "success_rate");
  assert.deepEqual(rows.map((r) => [r.value, r.samples, r.enough]), [[0.8, 10, true], [1, 9, false]]);
});

test("time rows are in seconds, count successes, and allow a null median", () => {
  const points = [point("tp1", [result()]), point("tp2", [result({ success_count: 0, success_rate: 0, median_latency_ms: null })])];
  const rows = buildChartRows(points, "median_latency_s");
  assert.deepEqual(rows.map((r) => [r.value, r.samples]), [[4.2, 8], [null, 0]]);
});

test("error rows need 5 verified samples to be rated", () => {
  const points = [point("tp1", [result()]), point("tp2", [result({ valid_error_count: 4, median_horizontal_error_m: 0.3 })])];
  const rows = buildChartRows(points, "median_error_m");
  assert.deepEqual(rows.map((r) => [r.value, r.samples, r.enough]), [[0.85, 6, true], [0.3, 4, false]]);
});

test("axisMax: 100% for success, at least 2 m and 10 s, rounded up", () => {
  const rows = (values: (number | null)[]) => values.map((value, i) => ({
    key: `${i}`, test_point_id: `${i}`, label: "", device_id: null, series: 0, value, samples: 0, enough: true, health_status: "green" as const,
  }));
  assert.equal(axisMax(rows([0.4]), "success_rate"), 1);
  assert.equal(axisMax(rows([0.3, null]), "median_error_m"), 2);
  assert.equal(axisMax(rows([3.1]), "median_error_m"), 3.5);
  assert.equal(axisMax(rows([]), "median_latency_s"), 10);
  assert.equal(axisMax(rows([12.4]), "median_latency_s"), 15);
});

test("axisTicks run from 0 to max in even steps", () => {
  assert.deepEqual(axisTicks(1, "success_rate"), [0, 0.25, 0.5, 0.75, 1]);
  assert.deepEqual(axisTicks(2, "median_error_m"), [0, 0.5, 1, 1.5, 2]);
  assert.deepEqual(axisTicks(6, "median_error_m"), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(axisTicks(15, "median_latency_s"), [0, 5, 10, 15]);
  assert.deepEqual(axisTicks(40, "median_latency_s"), [0, 10, 20, 30, 40]);
});

test("threshold lines match the health rules", () => {
  assert.deepEqual(CHART_THRESHOLDS.success_rate.map((t) => t.value), [0.6, 0.8]);
  assert.deepEqual(CHART_THRESHOLDS.median_error_m.map((t) => t.value), [1, 1.5]);
  assert.equal(CHART_THRESHOLDS.median_latency_s.length, 0);
});

test("values and ticks are formatted for people", () => {
  assert.equal(formatChartValue("success_rate", 0.733), "73%");
  assert.equal(formatChartValue("median_latency_s", 4.25), "4.3 s");
  assert.equal(formatChartValue("median_error_m", 0.851), "0.85 m");
  assert.equal(formatChartValue("median_error_m", null), "No data");
  assert.equal(formatTick("success_rate", 0.25), "25%");
  assert.equal(formatTick("median_error_m", 1.5), "1.5 m");
  assert.equal(formatTick("median_latency_s", 10), "10 s");
});
