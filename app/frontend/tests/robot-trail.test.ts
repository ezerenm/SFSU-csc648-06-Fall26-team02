// M5 robot trail readout tests

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  delaySeconds, delayTone, describeArrival, distanceToPolyline, medianDelaySeconds, offRoute,
  toTrail, trailStart, walkedMeters, type ArrivalAttempt, type TrailPoseRow,
} from "../lib/spatial/robotTrail";

const row = (id: string, x: number | null, z: number, captured: string, received: string): TrailPoseRow => ({
  sample_id: id,
  world_position: x === null ? null : { x_m: x, z_m: z },
  captured_at: captured,
  received_at: received,
});

const attempt = (fields: Partial<ArrivalAttempt>): ArrivalAttempt => ({
  attempt_id: "a1", test_point_id: "tp2", outcome: "success", started_at: "2026-12-08T20:00:00.000Z",
  latency_ms: 4100, horizontal_error_m: 0.84, error_is_valid: true, test_point: { label: "TP2 Back middle" },
  ...fields,
});

test("toTrail keeps samples with a position, oldest first, without duplicates", () => {
  const trail = toTrail([
    row("s3", 2, 0, "2026-12-08T20:00:02.000Z", "2026-12-08T20:00:02.400Z"),
    row("s1", 0, 0, "2026-12-08T20:00:00.000Z", "2026-12-08T20:00:00.500Z"),
    row("s2", null, 0, "2026-12-08T20:00:01.000Z", "2026-12-08T20:00:01.500Z"),
    row("s1", 0, 0, "2026-12-08T20:00:00.000Z", "2026-12-08T20:00:00.500Z"),
  ]);
  assert.deepEqual(trail.map((s) => s.sample_id), ["s1", "s3"]);
});

test("distanceToPolyline measures to the closest point on any piece of the line", () => {
  const line = [{ x_m: 0, z_m: 0 }, { x_m: 4, z_m: 0 }, { x_m: 4, z_m: 4 }];
  assert.equal(distanceToPolyline({ x_m: 2, z_m: 1 }, line), 1);
  assert.equal(distanceToPolyline({ x_m: 5, z_m: 2 }, line), 1);
  assert.equal(distanceToPolyline({ x_m: -3, z_m: 4 }, line), 5);
  assert.equal(distanceToPolyline({ x_m: 1, z_m: 1 }, [{ x_m: 1, z_m: 2 }]), 1);
  assert.equal(distanceToPolyline({ x_m: 1, z_m: 1 }, []), null);
});

test("offRoute flags the robot only past 1 m", () => {
  const line = [{ x_m: 0, z_m: 0 }, { x_m: 4, z_m: 0 }];
  assert.deepEqual(offRoute({ x_m: 2, z_m: 0.9 }, line), { distance_m: 0.9, isOff: false });
  assert.equal(offRoute({ x_m: 2, z_m: 1.6 }, line)?.isOff, true);
  assert.equal(offRoute(null, line), null);
  assert.equal(offRoute({ x_m: 0, z_m: 0 }, []), null);
});

test("delaySeconds is phone to server time, never negative", () => {
  assert.equal(delaySeconds({ captured_at: "2026-12-08T20:00:00.000Z", received_at: "2026-12-08T20:00:01.250Z" }), 1.25);
  assert.equal(delaySeconds({ captured_at: "2026-12-08T20:00:01.000Z", received_at: "2026-12-08T20:00:00.900Z" }), 0);
  assert.equal(delaySeconds({ captured_at: "not a time", received_at: "2026-12-08T20:00:00.900Z" }), null);
});

test("medianDelaySeconds and delayTone", () => {
  const trail = toTrail([
    row("a", 0, 0, "2026-12-08T20:00:00.000Z", "2026-12-08T20:00:00.400Z"),
    row("b", 0, 1, "2026-12-08T20:00:01.000Z", "2026-12-08T20:00:01.600Z"),
    row("c", 0, 2, "2026-12-08T20:00:02.000Z", "2026-12-08T20:00:05.000Z"),
  ]);
  assert.equal(medianDelaySeconds(trail), 0.6);
  assert.equal(medianDelaySeconds([]), null);
  assert.equal(delayTone(1.2), "good");
  assert.equal(delayTone(3), "warn");
  assert.equal(delayTone(9), "bad");
  assert.equal(delayTone(null), "none");
});

test("walkedMeters adds up the steps", () => {
  assert.equal(walkedMeters([{ x_m: 0, z_m: 0 }, { x_m: 3, z_m: 4 }, { x_m: 3, z_m: 6 }]), 7);
  assert.equal(walkedMeters([]), 0);
});

test("describeArrival uses the server's error against the tape mark", () => {
  assert.deepEqual(describeArrival(attempt({})), { text: "TP2 Back middle: 0.84 m from the tape mark (localized in 4.1 s)", tone: "good" });
  assert.equal(describeArrival(attempt({ horizontal_error_m: 1.2 })).tone, "warn");
  assert.equal(describeArrival(attempt({ horizontal_error_m: 1.85 })).tone, "bad");
  assert.equal(describeArrival(attempt({ error_is_valid: false })).text, "TP2 Back middle: localized in 4.1 s, error not measured");
  assert.deepEqual(describeArrival(attempt({ outcome: "timeout", latency_ms: null, horizontal_error_m: null, error_is_valid: false })),
    { text: "TP2 Back middle: no position in 30 s (timeout)", tone: "bad" });
  assert.equal(describeArrival(attempt({ outcome: "cancelled" })).tone, "none");
  assert.equal(describeArrival(attempt({ outcome: "tracking_loss" })).text, "TP2 Back middle: tracking loss");
  assert.deepEqual(describeArrival(null), { text: "no attempt yet", tone: "none" });
});

test("trailStart prefers the run start over the target time", () => {
  assert.equal(trailStart("2026-12-08T20:00:00.000Z", "2026-12-08T19:59:00.000Z"), "2026-12-08T20:00:00.000Z");
  assert.equal(trailStart(null, "2026-12-08T19:59:00.000Z"), "2026-12-08T19:59:00.000Z");
  assert.equal(trailStart(null, null), null);
});
