// M5 "while moving" accuracy tests

import assert from "node:assert/strict";
import { test } from "node:test";

import { movingSamples, offPathDistance, summarizeMoving } from "../lib/spatial/movingAccuracy";
import type { TrailSample } from "../lib/spatial/robotTrail";

const at = (seconds: number) => new Date(Date.UTC(2026, 11, 8, 18, 0, 0) + seconds * 1000).toISOString();
const sample = (s: number, x: number, z: number, delayMs = 500): TrailSample => ({
  sample_id: "s" + s, x_m: x, z_m: z, captured_at: at(s), received_at: new Date(Date.parse(at(s)) + delayMs).toISOString(),
});
const PATHS = [[{ x_m: 0, z_m: 0 }, { x_m: 10, z_m: 0 }]];

test("offPathDistance picks the nearest path", () => {
  assert.equal(offPathDistance({ x_m: 5, z_m: 2 }, [...PATHS, [{ x_m: 0, z_m: 3 }, { x_m: 10, z_m: 3 }]]), 1);
  assert.equal(offPathDistance({ x_m: 5, z_m: 2 }, []), null);
});

test("movingSamples keeps walking steps, drops standing still, jumps and gaps", () => {
  const trail = [sample(0, 0, 0), sample(1, 0, 0.02), sample(2, 1, 0), sample(3, 9, 0), sample(20, 9.5, 0), sample(21, 10, 0)];
  assert.deepEqual(movingSamples(trail).map((s) => s.sample_id), ["s2", "s21"]);
});

test("summarizeMoving buckets off-path distance and delay", () => {
  const trail = [sample(0, 0, 0, 400), sample(1, 1, 0.2, 600), sample(2, 2, 0.8, 800), sample(3, 3, 1.5, 1000), sample(4, 3.5, 2.5, 3000)];
  const summary = summarizeMoving(trail, PATHS);
  assert.equal(summary.samples, 5);
  assert.equal(summary.movingSamples, 4);
  assert.deepEqual(summary.buckets.map((b) => b.count), [1, 1, 1, 1]);
  assert.equal(summary.withinOneMeterShare, 0.5);
  assert.equal(summary.medianOffPathM, 1.15);
  assert.equal(summary.medianDelayS, 0.8);
  assert.equal(summary.from, at(0));
});

test("summarizeMoving with no samples", () => {
  const summary = summarizeMoving([], PATHS);
  assert.deepEqual([summary.movingSamples, summary.medianOffPathM, summary.withinOneMeterShare, summary.medianDelayS], [0, null, null, null]);
});
