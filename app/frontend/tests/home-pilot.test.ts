// Home page pilot view tests

import assert from "node:assert/strict";
import { test } from "node:test";

import { pilotPointsFromHealth, pilotTotals, robotOnLoop, splitLabel, STOP_PAUSE_S } from "../lib/spatial/homePilot";

const result = (fields: Record<string, unknown>) => ({
  attempt_count: 9, success_count: 1, median_horizontal_error_m: 1.66, median_latency_ms: 15657,
  health_status: "gray", reason: "Only 9 of 10 attempts needed", ...fields,
});

test("splitLabel separates the TP number from its name", () => {
  assert.deepEqual(splitLabel("B Front left"), { short: "B", name: "Front left" });
  assert.deepEqual(splitLabel("TP2 Back middle"), { short: "TP2", name: "Back middle" });
  assert.deepEqual(splitLabel("Door"), { short: "Door", name: "" });
});

test("pilotPointsFromHealth makes one sorted card per real test point", () => {
  const cards = pilotPointsFromHealth({ points: [
    { test_point_id: "b", label: "TP10 Far", is_synthetic: false, results: [] },
    { test_point_id: "a", label: "TP1 Door", is_synthetic: false, results: [result({}), result({ attempt_count: 2, health_status: "green" })] },
    { test_point_id: "s", label: "TP9 Fake", is_synthetic: true, results: [result({})] },
  ] });
  assert.deepEqual(cards.map((c) => c.short), ["TP1", "TP10"]);
  assert.equal(cards[0].attempts, 9);
  assert.equal(cards[0].status, "gray");
  assert.equal(cards[0].median_error_m, 1.66);
  assert.deepEqual([cards[1].attempts, cards[1].status, cards[1].reason], [0, "gray", "No tries yet"]);
});

test("pilotPointsFromHealth treats unknown colors and bad answers as gray or empty", () => {
  assert.equal(pilotPointsFromHealth({ points: [{ test_point_id: "a", label: "TP1 Door", results: [result({ health_status: "purple" })] }] })[0].status, "gray");
  assert.deepEqual(pilotPointsFromHealth(null), []);
  assert.deepEqual(pilotPointsFromHealth({ error: "x" }), []);
});

test("pilotTotals adds tries, successes and rated points", () => {
  const cards = pilotPointsFromHealth({ points: [
    { test_point_id: "a", label: "TP1 Door", results: [result({})] },
    { test_point_id: "b", label: "TP2 Back", results: [result({ attempt_count: 12, success_count: 10, health_status: "green" })] },
  ] });
  assert.deepEqual(pilotTotals(cards), { attempts: 21, successes: 11, rated: 1 });
});

test("robotOnLoop pauses at each stop, then walks toward the next point", () => {
  const loop = [{ stop: "TP1", at: { x_m: 0, z_m: 0 } }, { stop: "TP2", at: { x_m: 0, z_m: 9 } }];
  assert.equal(robotOnLoop(0.5, loop).stop, "TP1");
  const walking = robotOnLoop(STOP_PAUSE_S + 5, loop);
  assert.equal(walking.stop, null);
  assert.ok(Math.abs(walking.at.z_m - 4.5) < 1e-9);
  assert.equal(robotOnLoop(STOP_PAUSE_S + 10 + 0.1, loop).stop, "TP2");
  assert.deepEqual(robotOnLoop(-1, loop).at.x_m, 0);
});
